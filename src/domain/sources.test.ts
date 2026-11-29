import { FDA_SPILLING_THE_BEANS } from '@/domain/presets/builtin';
import { ABOUT_SOURCES, SOURCES } from '@/domain/sources';

/** True for a real calendar date written as YYYY-MM-DD. */
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

describe('About page sources (PD12)', () => {
  it('lists every source with a citation, a title, and a publication', () => {
    expect(ABOUT_SOURCES.length).toBeGreaterThan(0);
    for (const source of ABOUT_SOURCES) {
      expect(source.citation.trim()).not.toBe('');
      expect(source.title.trim()).not.toBe('');
      expect(source.publication.trim()).not.toBe('');
    }
  });

  it('gives every source an https URL', () => {
    for (const source of ABOUT_SOURCES) {
      const url = new URL(source.url);
      expect({ id: source.id, protocol: url.protocol }).toEqual({ id: source.id, protocol: 'https:' });
    }
  });

  it('gives every source a valid ISO access date', () => {
    for (const source of ABOUT_SOURCES) {
      expect({ id: source.id, valid: isIsoDate(source.accessed) }).toEqual({
        id: source.id,
        valid: true,
      });
    }
  });

  it('gives every source a unique id', () => {
    const ids = ABOUT_SOURCES.map((source) => source.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps every DOI free of a URL prefix', () => {
    for (const source of ABOUT_SOURCES) {
      if (source.doi !== undefined) {
        expect({ id: source.id, doi: source.doi }).toEqual({
          id: source.id,
          doi: source.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, ''),
        });
      }
    }
  });

  it('includes every entry from SOURCES', () => {
    expect([...ABOUT_SOURCES]).toEqual(Object.values(SOURCES));
  });

  it('takes the FDA entry from the built-in presets\' FDA source (PD12)', () => {
    const fda = SOURCES.fdaSpillingTheBeans;
    expect(fda.title).toBe(FDA_SPILLING_THE_BEANS.title);
    expect(fda.url).toBe(FDA_SPILLING_THE_BEANS.url);
    expect(fda.accessed).toBe(FDA_SPILLING_THE_BEANS.accessed);
    expect(fda.publication).toBe(FDA_SPILLING_THE_BEANS.publisher);
  });
});
