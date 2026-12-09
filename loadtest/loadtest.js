// Load test for the Community Resource Navigator, free-tier friendly.
//
//   k6 run -e PEAK=50  loadtest.js
//   k6 run -e PEAK=100 loadtest.js
//   k6 run -e PEAK=250 loadtest.js
//   k6 run -e PEAK=500 loadtest.js
//
// Two scenarios run together:
//   browse: PEAK virtual users reading /api/resources, a city filter and /api/cities.
//           These endpoints have no per-IP limit, so this measures what Vercel ->
//           Railway -> Supabase can serve. No AI involved.
//   search: real searches at SEARCH_RATE per minute (default 6). Each search costs 2 Gemini
//           calls (interpret + summary), so 6/min = 12 calls/min, under Gemini's 15/min.
//           This checks the AI path works under browse load and measures its real latency.
//
// Everything comes from one PC, so the app sees one visitor: search is capped at 30/min
// per IP by design, and going above that only measures the rate limiter (429s).
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

const BASE = __ENV.BASE || 'https://resource-navigator-three.vercel.app';
const PEAK = Number(__ENV.PEAK || 50);
const SEARCH_RATE = Number(__ENV.SEARCH_RATE || 6);

const rateLimited = new Counter('rate_limited_429');
const aiAnswered = new Rate('search_ai_interpreted');
const summaries = new Rate('search_summary_written');

export const options = {
    scenarios: {
        browse: {
            executor: 'ramping-vus',
            exec: 'browse',
            startVUs: 0,
            stages: [
                { duration: '30s', target: PEAK }, // ramp up
                { duration: '1m', target: PEAK }, // hold
                { duration: '15s', target: 0 }, // ramp down
            ],
            gracefulRampDown: '10s',
        },
        search: {
            executor: 'constant-arrival-rate',
            exec: 'search',
            rate: SEARCH_RATE,
            timeUnit: '1m',
            duration: '1m45s',
            preAllocatedVUs: 3,
            maxVUs: 6,
        },
    },
    thresholds: {
        'http_req_failed{scenario:browse}': ['rate<0.01'],
        'http_req_duration{scenario:browse}': ['p(95)<1000'],
        'http_req_duration{scenario:search,endpoint:search}': ['p(95)<6000'],
        rate_limited_429: ['count==0'],
    },
};

const headers = { 'Content-Type': 'application/json', 'Accept-Encoding': 'gzip' };

function noteLimit(res) {
    if (res.status === 429) rateLimited.add(1);
}

export function browse() {
    const r1 = http.get(`${BASE}/api/resources`, { headers, tags: { endpoint: 'resources' } });
    check(r1, { 'resources 200': (r) => r.status === 200 });
    const r2 = http.get(`${BASE}/api/resources?city=Surrey`, { headers, tags: { endpoint: 'filter' } });
    check(r2, {
        'filter 200': (r) => r.status === 200,
        'filter only Surrey': (r) => r.status === 200 && r.json('resources').every((x) => x.city === 'Surrey'),
    });
    const r3 = http.get(`${BASE}/api/cities`, { headers, tags: { endpoint: 'cities' } });
    check(r3, { 'cities 200': (r) => r.status === 200 });
    [r1, r2, r3].forEach(noteLimit);
    sleep(1 + Math.random() * 2); // think time, like a real user
}

const QUERIES = ['I need food', 'help paying rent', 'free legal advice', 'senior support in Burnaby'];

export function search() {
    const query = QUERIES[Math.floor(Math.random() * QUERIES.length)];
    const r = http.post(`${BASE}/api/search`, JSON.stringify({ query }), {
        headers,
        tags: { endpoint: 'search' },
    });
    noteLimit(r);
    check(r, { 'search 200': (res) => res.status === 200, 'not rate limited': (res) => res.status !== 429 });
    if (r.status !== 200) return;

    const body = r.json();
    aiAnswered.add(body.ai && body.ai.interpreted_by !== null);

    // The page asks for the summary right after the cards; do the same.
    if (body.summary_available) {
        const s = http.post(
            `${BASE}/api/search/summary`,
            JSON.stringify({ query, resource_ids: body.results.map((x) => x.resource_id) }),
            { headers, tags: { endpoint: 'summary' } },
        );
        noteLimit(s);
        check(s, { 'summary 200': (res) => res.status === 200 });
        summaries.add(s.status === 200 && s.json('summary') !== null);
    }
}

export function handleSummary(data) {
    return {
        [`report-${PEAK}.html`]: htmlReport(data),
        [`summary-${PEAK}.json`]: JSON.stringify(data, null, 2),
        stdout: textSummary(data, { indent: ' ', enableColors: true }),
    };
}
