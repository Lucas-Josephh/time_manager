import { describe, expect, it } from 'vitest';
import { appendUnique } from './TeamGroups';

describe('appendUnique', () => {
  it('preserves the original items and order when pages overlap', () => {
    const current = [
      { id: 'a', name: 'Original' },
      { id: 'b', name: 'Second' },
    ];
    const incoming = [
      { id: 'b', name: 'Changed' },
      { id: 'c', name: 'Third' },
    ];

    expect(appendUnique(current, incoming, (item) => item.id)).toEqual([
      ...current,
      incoming[1],
    ]);
    expect(current).toHaveLength(2);
    expect(incoming).toHaveLength(2);
  });

  it('also removes duplicates within the incoming page using the supplied key', () => {
    const incoming = [
      { organization: { id: 'a' }, name: 'First' },
      { organization: { id: 'a' }, name: 'Duplicate' },
      { organization: { id: 'b' }, name: 'Second' },
    ];

    expect(appendUnique([], incoming, (item) => item.organization.id)).toEqual([
      incoming[0],
      incoming[2],
    ]);
  });

  it('returns a separate array for an empty incoming page', () => {
    const current = [{ id: 'a' }];
    const result = appendUnique(current, [], (item) => item.id);

    expect(result).toEqual(current);
    expect(result).not.toBe(current);
  });
});
