import { getEarlierScreens } from './requestConnections'

it('uses section order before screen order, excluding the current and later screens', () => {
  const sections = [
    { id: 'later-section', displayOrder: 2 },
    { id: 'current-section', displayOrder: 1 },
    { id: 'earlier-section', displayOrder: 0 },
  ]
  const screens = [
    { id: 'later', sectionId: 'later-section', displayOrder: 0 },
    { id: 'current', sectionId: 'current-section', displayOrder: 1 },
    { id: 'earlier', sectionId: 'earlier-section', displayOrder: 9 },
    { id: 'previous', sectionId: 'current-section', displayOrder: 0 },
    { id: 'next', sectionId: 'current-section', displayOrder: 2 },
  ]

  expect(
    getEarlierScreens('current', screens, sections).map(({ id }) => id),
  ).toEqual(['earlier', 'previous'])
  expect(getEarlierScreens('earlier', screens, sections)).toEqual([])
  expect(getEarlierScreens('missing', screens, sections)).toEqual([])
  expect(screens[0].id).toBe('later')
})
