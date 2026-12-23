interface OrderedSection {
  id?: string | null
  displayOrder?: number | null
}

interface OrderedScreen {
  id: string
  sectionId: string
  displayOrder?: number | null
}

export const getEarlierScreens = <T extends OrderedScreen>(
  screenId: string,
  screens: readonly T[],
  sections: readonly OrderedSection[],
): T[] => {
  const sectionOrder = new Map(
    [...sections]
      .sort(
        (a, b) =>
          (a.displayOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.displayOrder ?? Number.MAX_SAFE_INTEGER),
      )
      .map((section, index) => [section.id, index]),
  )
  const orderedScreens = screens
    .filter((screen) => sectionOrder.has(screen.sectionId))
    .sort(
      (a, b) =>
        (sectionOrder.get(a.sectionId) ?? Number.MAX_SAFE_INTEGER) -
          (sectionOrder.get(b.sectionId) ?? Number.MAX_SAFE_INTEGER) ||
        (a.displayOrder ?? Number.MAX_SAFE_INTEGER) -
          (b.displayOrder ?? Number.MAX_SAFE_INTEGER),
    )
  const index = orderedScreens.findIndex((screen) => screen.id === screenId)
  return index < 0 ? [] : orderedScreens.slice(0, index)
}
