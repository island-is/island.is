import {
  buildDescriptionField,
  buildHiddenInput,
  buildMultiField,
  buildRadioField,
  buildTextField,
  buildSubSection,
  getValueViaPath,
  NO,
  YES,
} from '@island.is/application/core'
import { FAKE_AGE } from '../../lib/constants'

// TEMPORARY (local/dev testing only): saves `fakeData` to the answers before
// the registry lookups run. The shared driving license service then returns a
// full B license, a Þjóðskrá photo and an RLS photo instead of calling RLS, and eligibility
// uses FAKE_AGE instead of the national registry age, so every check passes.
// Remove before this template ships.
export const fakeDataSubSection = buildSubSection({
  id: 'fakeDataStep',
  title: 'Gervigögn',
  children: [
    buildMultiField({
      id: 'fakeData',
      title: 'Gervigögn',
      children: [
        buildDescriptionField({
          id: 'fakeDataDescription',
          description:
            'Tímabundið fyrir prófanir: með gervigögnum fæst fullt B-skírteini, myndir úr Þjóðskrá og ökuskírteinaskrá og aldur (sjálfgefið 70, breytanlegur hér að neðan) án þess að sækja gögn til RLS.',
        }),
        buildRadioField({
          id: 'fakeData.useFakeData',
          title: 'Nota gervigögn?',
          width: 'half',
          defaultValue: YES,
          options: [
            { value: YES, label: 'Já' },
            { value: NO, label: 'Nei' },
          ],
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
        // Editable so both age groups can be tested: 65–74 chooses the
        // renewal type, 75 and over always renews with a certificate.
        buildTextField({
          id: 'fakeData.age',
          title: 'Aldur umsækjanda',
          variant: 'number',
          width: 'half',
          defaultValue: String(FAKE_AGE),
          condition: (answers) =>
            getValueViaPath(answers, 'fakeData.useFakeData') === YES,
        }),
      ],
    }),
  ],
})
