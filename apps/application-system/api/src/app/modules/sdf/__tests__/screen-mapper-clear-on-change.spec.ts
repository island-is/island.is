import { FormBuilder } from '@island.is/application/core'
import { convertFormToScreens } from '@island.is/application/screen-compiler'
import type { MultiFieldScreen } from '@island.is/application/screen-compiler'
import { Application, FormItemTypes } from '@island.is/application/types'

import { FormTextResolver } from '../i18n-resolver.service'
import { mapScreenToComponents } from '../screen-mapper'

describe('mapScreenToComponents — clearOnChange metadata', () => {
  const buildComponents = () => {
    const form = new FormBuilder('f', 'Form')
      .addSection('sec', 'Section', (section) => {
        section.addPage('page1', 'Page', (page) => {
          page
            .addSelectField('selectField', 'Select', {
              options: [{ label: 'One', value: 'one' }],
              clearOnChange: ['dependentA'],
              clearOnChangeDefaultValue: 'none',
            })
            .addSearchField('searchField', 'Search', {
              searchAction: 'searchThings',
              options: [],
              clearOnChange: ['dependentB'],
            })
            .addDateField('dateField', 'Date', {
              clearOnChange: ['dependentC'],
            })
            .addSelectField('functionField', 'Select with a function', {
              options: [{ label: 'One', value: 'one' }],
              clearOnChange: () => ['dependentD'],
            })
            .addDateField('plainDateField', 'Date without clearing')
        })
      })
      .build()

    const screens = convertFormToScreens(form, {}, {}, null)
    const multi = screens.find(
      (s): s is MultiFieldScreen =>
        'type' in s &&
        (s as { type: string }).type === FormItemTypes.MULTI_FIELD &&
        (s as MultiFieldScreen).id === 'page1',
    )
    if (!multi) {
      throw new Error('Expected page1 multi field screen')
    }

    const resolver = {
      resolve: (v: unknown) =>
        typeof v === 'string' ? v : v != null ? String(v) : '',
    } as unknown as FormTextResolver

    return mapScreenToComponents(multi, resolver, {} as Application)
  }

  it('maps clearOnChange and its default value for select, search and date fields', () => {
    const components = buildComponents()
    const byId = (id: string) => components.find((c) => c.id === id)

    expect(byId('selectField')).toMatchObject({
      clearOnChange: ['dependentA'],
      clearOnChangeDefaultValue: 'none',
    })
    expect(byId('searchField')).toMatchObject({
      clearOnChange: ['dependentB'],
    })
    expect(byId('dateField')).toMatchObject({ clearOnChange: ['dependentC'] })
  })

  it('resolves a clearOnChange function against the application', () => {
    const fn = buildComponents().find((c) => c.id === 'functionField')

    expect(fn?.clearOnChange).toEqual(['dependentD'])
  })

  it('leaves clearOnChange off a field that does not set it', () => {
    const plain = buildComponents().find((c) => c.id === 'plainDateField')

    expect(plain?.clearOnChange).toBeUndefined()
    expect(plain?.clearOnChangeDefaultValue).toBeUndefined()
  })
})
