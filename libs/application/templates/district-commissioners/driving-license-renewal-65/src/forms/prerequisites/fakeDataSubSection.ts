import {
  buildDescriptionField,
  buildHiddenInput,
  buildHiddenInputWithWatchedValue,
  buildMultiField,
  buildRadioField,
  buildTextField,
  buildSubSection,
  getValueViaPath,
  NO,
  YES,
} from '@island.is/application/core'
import { FormValue } from '@island.is/application/types'
import { FAKE_AGE } from '../../lib/constants'

// TEMPORARY (dev only): the shared lookups return fake RLS data when
// `fakeData` is set. Remove before this template ships.

const usesFakeData = (answers: FormValue) =>
  getValueViaPath(answers, 'fakeData.useFakeData') === YES

const question = (
  id: string,
  title: string,
  description?: string,
  condition?: (answers: FormValue) => boolean,
  space: 0 | 4 = 4,
) =>
  buildDescriptionField({
    id: `fakeData${id}Question`,
    title,
    titleVariant: 'h4',
    description,
    space,
    condition,
  })

const yesNo = [
  { value: YES, label: 'Já' },
  { value: NO, label: 'Nei' },
]

export const fakeDataSubSection = buildSubSection({
  id: 'fakeDataStep',
  title: 'Gervigögn',
  children: [
    buildMultiField({
      id: 'fakeData',
      title: 'Gervigögn',
      description:
        'Tímabundið fyrir prófanir. Með gervigögnum fæst fullt B-skírteini og myndir úr Þjóðskrá og ökuskírteinaskrá án þess að sækja gögn til RLS.',
      children: [
        question('UseFakeData', 'Nota gervigögn?', undefined, undefined, 0),
        buildRadioField({
          id: 'fakeData.useFakeData',
          title: '',
          space: 0,
          width: 'half',
          defaultValue: YES,
          options: yesNo,
        }),
        buildHiddenInput({
          id: 'fakeData.currentLicense',
          defaultValue: 'B',
        }),
        buildHiddenInput({
          id: 'fakeData.hasThjodskraPhoto',
          defaultValue: YES,
        }),
        buildHiddenInput({
          id: 'fakeData.hasRLSPhoto',
          defaultValue: YES,
        }),
        // Editable so both age groups can be tested.
        question(
          'Age',
          'Hvað er umsækjandi gamall?',
          '65–74 ára svara heilbrigðisyfirlýsingu. 75 ára og eldri skila alltaf læknisvottorði.',
          usesFakeData,
        ),
        buildTextField({
          id: 'fakeData.age',
          title: 'Aldur',
          variant: 'number',
          width: 'half',
          defaultValue: String(FAKE_AGE),
          condition: usesFakeData,
        }),
        question(
          'ExtendedRights',
          'Er umsækjandi með aukin ökuréttindi?',
          'Með aukin ökuréttindi velur umsækjandi yngri en 75 ára hvort aukin ökuréttindi eru endurnýjuð.',
          usesFakeData,
        ),
        buildRadioField({
          id: 'fakeData.hasExtendedRights',
          title: '',
          space: 0,
          width: 'half',
          defaultValue: NO,
          options: yesNo,
          condition: usesFakeData,
        }),
        // "Já" adds C to the fake license.
        buildHiddenInputWithWatchedValue({
          id: 'fakeData.advancedCategories',
          watchValue: 'fakeData.hasExtendedRights',
          valueModifier: (value) => (value === YES ? ['C'] : []),
        }),
      ],
    }),
  ],
})
