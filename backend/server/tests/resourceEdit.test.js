import { describe, expect, it } from 'vitest';
import { parseNewResource, parseResourceEdit } from '../src/services/resourceEdit.js';

function message(body) {
  try {
    parseResourceEdit(body);
  } catch (err) {
    expect(err.status).toBe(400);
    expect(err.code).toBe('INVALID_RESOURCE');
    return err.message;
  }
  throw new Error('expected parseResourceEdit to throw');
}

describe('parseResourceEdit', () => {
  it('returns only the fields sent, trimmed, with empty optional fields cleared', () => {
    expect(
      parseResourceEdit({
        contact_phone: ' 604-555-0100 ',
        description: 'Line one\r\nLine two',
        language_support: '   ',
        physical_address: null,
      }),
    ).toEqual({
      contact_phone: '604-555-0100',
      description: 'Line one\nLine two',
      language_support: null,
      physical_address: null,
    });
  });

  it('accepts a valid category and website', () => {
    expect(
      parseResourceEdit({ service_type: 'Legal Aid', official_url: 'https://example.org/help' }),
    ).toEqual({ service_type: 'Legal Aid', official_url: 'https://example.org/help' });
  });

  it.each([
    [undefined, /JSON object/],
    [[], /JSON object/],
    [{}, /Nothing to change/],
    [{ resource_id: 5 }, /can't be edited/],
    [{ created_at: 'x' }, /can't be edited/],
    [{ service_name: '' }, /Name is required/],
    [{ city: null }, /City is required/],
    [{ service_type: 'Pets' }, /Category must be one of/],
    [{ official_url: 'javascript:alert(1)' }, /web address/],
    [{ official_url: 'example.org' }, /web address/],
    [{ official_url: 'https://localhost' }, /web address/],
    [{ contact_phone: 6045550100 }, /must be text/],
    [{ service_name: 'a'.repeat(201) }, /at most 200/],
    [{ service_name: 'Two\nlines' }, /aren't allowed/],
    [{ description: 'bell\u0007' }, /aren't allowed/],
  ])('rejects %j', (body, expected) => {
    expect(message(body)).toMatch(expected);
  });
});

describe('parseNewResource', () => {
  const NEW = { service_name: 'Food Bank', service_type: 'Food', city: 'Surrey' };

  it('accepts a listing with name, category and city', () => {
    expect(parseNewResource({ ...NEW, contact_phone: '604-555-0100', description: '' })).toEqual({
      ...NEW,
      contact_phone: '604-555-0100',
      description: null,
    });
  });

  it.each(['service_name', 'service_type', 'city'])('requires %s', (field) => {
    const { [field]: _left, ...body } = NEW;
    expect(() => parseNewResource(body)).toThrow(/required/);
  });

  it('applies the same rules as an edit', () => {
    expect(() => parseNewResource({ ...NEW, official_url: 'not a url' })).toThrow(/web address/);
    expect(() => parseNewResource({ ...NEW, resource_id: 1 })).toThrow(/can't be edited/);
  });
});
