import { FormSystemForm } from '@island.is/api/schema'
import { getEarlierScreens } from '@island.is/form-system/shared'
import { describe, expect, it } from '@jest/globals'
import { moveNavbarItem, NavbarDrop } from './moveNavbarItem'

describe('screen drop request eligibility', () => {
  it.each<{
    drop: NavbarDrop
    target: string
    earlier: string[]
  }>([
    {
      drop: {
        activeType: 'Screen',
        overType: 'Screen',
        activeId: 'last',
        overId: 'current',
      },
      target: 'current',
      earlier: ['first', 'last'],
    },
    {
      drop: {
        activeType: 'Screen',
        overType: 'Screen',
        activeId: 'last',
        overId: 'next-section',
      },
      target: 'next-section',
      earlier: ['first', 'current', 'last'],
    },
    {
      drop: {
        activeType: 'Screen',
        overType: 'ClosedSection',
        activeId: 'last',
        overId: 'second',
      },
      target: 'last',
      earlier: ['first', 'current', 'next-section'],
    },
  ])(
    'matches the navbar after dropping onto $drop.overId',
    ({ drop, target, earlier }) => {
      const unaffected = {
        id: 'unaffected',
        sectionId: 'third',
        displayOrder: 7,
      }
      const form: FormSystemForm = {
        sections: [
          { id: 'first', displayOrder: 0 },
          { id: 'second', displayOrder: 1 },
          { id: 'third', displayOrder: 2 },
        ],
        screens: [
          { id: 'first', sectionId: 'first', displayOrder: 0 },
          { id: 'current', sectionId: 'first', displayOrder: 1 },
          { id: 'last', sectionId: 'first', displayOrder: 2 },
          { id: 'next-section', sectionId: 'second', displayOrder: 0 },
          unaffected,
        ],
      }
      const result = moveNavbarItem(form, drop)
      const screens =
        result.screens?.flatMap((screen) => (screen ? [screen] : [])) ?? []
      const sections =
        result.sections?.flatMap((section) => (section ? [section] : [])) ?? []
      expect(
        getEarlierScreens(target, screens, sections).map((screen) => screen.id),
      ).toEqual(earlier)
      expect(screens.find((screen) => screen.id === unaffected.id)).toBe(
        unaffected,
      )
      expect(form.screens?.[2]).toMatchObject({
        sectionId: 'first',
        displayOrder: 2,
      })
    },
  )
})
