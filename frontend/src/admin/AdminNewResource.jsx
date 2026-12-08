import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api/client.js';
import { useApi } from '../lib/useApi.js';
import { ErrorMessage } from '../components/Status.jsx';
import { useAdminSession } from './adminSessionContext.js';
import EditDetailsForm from './EditDetailsForm.jsx';

const NEW_WARNING =
  'A new listing starts as Pending review. It stays hidden from the public until someone checks it against the verification checklist and approves it.';

/** Administrators add a listing. It is saved as Pending and opens on its review page. */
export default function AdminNewResource() {
  const navigate = useNavigate();
  const { user } = useAdminSession();
  const types = useApi('admin-service-types', api.admin.serviceTypes);

  let body;
  if (user.role !== 'administrator') {
    body = <ErrorMessage error={{ message: 'Only administrators can add listings.' }} />;
  } else if (types.status === 'loading') {
    body = (
      <p className="text-slate-500" role="status">
        Loading…
      </p>
    );
  } else if (types.status === 'error') {
    body = <ErrorMessage error={types.error} />;
  } else {
    body = (
      <EditDetailsForm
        resource={{}}
        serviceTypes={types.data.service_types}
        save={api.admin.createResource}
        submitLabel="Add listing"
        warning={NEW_WARNING}
        onCancel={() => navigate('/admin')}
        onSaved={({ resource }) => {
          window.scrollTo(0, 0);
          navigate(`/admin/resources/${resource.resource_id}`, {
            state: {
              notice: `"${resource.service_name}" was added as Pending. Check it against the checklist below to publish it.`,
            },
          });
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        to="/admin"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-slate-900">Add a listing</h1>
      <p className="mt-2 text-slate-600">Enter the details from the organization&apos;s official sources.</p>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {body}
      </section>
    </div>
  );
}
