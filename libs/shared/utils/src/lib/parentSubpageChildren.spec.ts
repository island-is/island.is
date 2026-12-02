import { orderParentSubpageChildren } from './parentSubpageChildren'

const entry = (id: string, updatedAt?: string) => ({
  sys: { id, updatedAt },
})
const ids = (entries: { sys: { id: string } }[]) =>
  entries.map((entry) => entry.sys.id)

describe('orderParentSubpageChildren', () => {
  it('orders children by their position in pages', () => {
    expect(
      ids(
        orderParentSubpageChildren(
          [entry('c'), entry('a'), entry('b')],
          [entry('a'), entry('b'), entry('c')],
        ),
      ),
    ).toEqual(['c', 'a', 'b'])
  })

  it('ignores entries in pages that are not children', () => {
    expect(
      ids(
        orderParentSubpageChildren(
          [entry('x'), entry('b'), entry('y'), entry('a')],
          [entry('a'), entry('b')],
        ),
      ),
    ).toEqual(['b', 'a'])
  })

  it('puts children missing from pages last, in the order they were added (last published)', () => {
    // C was created long before D, but D was added (and published) first
    expect(
      ids(
        orderParentSubpageChildren(
          [entry('a'), entry('b')],
          [
            entry('c', '2026-12-02T10:05:00Z'),
            entry('a', '2020-01-01T00:00:00Z'),
            entry('d', '2026-12-02T10:00:00Z'),
            entry('b', '2025-01-01T00:00:00Z'),
          ],
        ),
      ),
    ).toEqual(['a', 'b', 'd', 'c'])
  })

  it('handles missing pages, empty links and duplicates', () => {
    expect(
      ids(
        orderParentSubpageChildren(undefined, [
          entry('b', '2022-01-01T00:00:00Z'),
          entry('a', '2021-01-01T00:00:00Z'),
          entry('b', '2022-01-01T00:00:00Z'),
        ]),
      ),
    ).toEqual(['a', 'b'])
    expect(
      ids(
        orderParentSubpageChildren(
          [null, undefined, entry('a'), entry('b'), entry('a')],
          [entry('b'), entry('a')],
        ),
      ),
    ).toEqual(['a', 'b'])
  })

  it('does not change the children array it is given', () => {
    const children = [entry('a'), entry('b')]
    orderParentSubpageChildren([entry('b'), entry('a')], children)
    expect(ids(children)).toEqual(['a', 'b'])
  })
})
