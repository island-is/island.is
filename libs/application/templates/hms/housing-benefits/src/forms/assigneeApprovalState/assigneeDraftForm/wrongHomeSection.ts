import {
  buildCheckboxField,
  buildDescriptionField,
  buildHiddenInput,
  buildMultiField,
  buildRadioField,
  buildSection,
  buildImageField,
  getValueViaPath,
} from '@island.is/application/core'
import { FormValue } from '@island.is/application/types'
import { BffUser } from '@island.is/shared/types'
import { HandShake } from '@island.is/application/assets/graphics'
import * as m from '../../../lib/messages'
import { nationalIdPreface } from '../../../utils/assigneeUtils'
import { shouldShowRefetchNationalRegistrySection } from '../../../utils/conditions'
import { doesAssigneeAddressMatchRentalContract } from '../../../utils/rentalAgreementUtils'
import { LegalDomicileOption } from '../../../utils/constants'
import {
  exemptionReasonOptions,
  legalDomicileOptions,
} from '../../../utils/exemptionOptions'
import { isAssigneeExemptionRequested } from '../../../utils/utils'

const isExemptionSelected = (
  answers: FormValue,
  _externalData: unknown,
  user: BffUser | null,
) => isAssigneeExemptionRequested(answers, user)

const isNationalRegistrySelected = (
  answers: FormValue,
  externalData: unknown,
  user: BffUser | null,
) => !isExemptionSelected(answers, externalData, user)

export const wrongHomeSection = buildSection({
  condition: (answers, externalData, user) => {
    return !doesAssigneeAddressMatchRentalContract(answers, externalData, user)
  },
  id: 'wrongHomeSection',
  title: m.assigneeDraft.wrongHomeTitle,
  children: [
    buildMultiField({
      id: 'wrongHome',
      title: m.assigneeDraft.wrongHomeMultiFieldTitle,
      description: m.assigneeDraft.wrongHomeDescription,
      children: [
        buildDescriptionField({
          id: 'wrongHome.reason2',
          description: m.assigneeDraft.wrongHomeDescription2,
          marginBottom: 4,
        }),
        buildDescriptionField({
          id: 'wrongHome.reason3',
          description: m.assigneeDraft.wrongHomeDescription3,
          marginBottom: 6,
        }),
        buildImageField({
          id: 'wrongHome.image',
          image: HandShake,
          marginBottom: 4,
        }),
        buildDescriptionField({
          id: 'wrongHome.legalDomicileOptionDescription',
          description: m.assigneeDraft.wrongHomeOptionDescription,
          marginBottom: 2,
        }),
        buildRadioField({
          id: (application, user) =>
            nationalIdPreface(
              application,
              user,
              'wrongHome.legalDomicileOption',
            ),
          width: 'half',
          largeButtons: true,
          defaultValue: LegalDomicileOption.NATIONAL_REGISTRY,
          marginBottom: 4,
          options: legalDomicileOptions,
        }),
        buildDescriptionField({
          id: 'wrongHome.exemptionDescription',
          condition: isExemptionSelected,
          title: m.draftMessages.exemptionSection.reasonTitle,
          titleVariant: 'h4',
          description: m.draftMessages.exemptionSection.description2,
          marginBottom: 2,
        }),
        // Only read when the exemption option is selected; a stale value left behind
        // after switching back to the national registry option is ignored.
        buildRadioField({
          id: (application, user) =>
            nationalIdPreface(application, user, 'wrongHome.exemptionReason'),
          condition: isExemptionSelected,
          title: m.draftMessages.exemptionSection.reasonRadioTitle,
          titleVariant: 'h4',
          largeButtons: true,
          options: exemptionReasonOptions,
        }),
        buildDescriptionField({
          id: 'wrongHome.shouldRefetchNationalRegistryDescription',
          condition: isNationalRegistrySelected,
          description: m.assigneeDraft.wrongHomeDescription4,
          marginBottom: 6,
        }),
        buildCheckboxField({
          id: (application, user) =>
            nationalIdPreface(application, user, 'wrongHome.addressUpdated'),
          condition: isNationalRegistrySelected,
          title: '',
          options: [
            {
              value: 'confirmed',
              label: m.assigneeDraft.wrongHomeCheckboxLabel,
            },
          ],
          clearOnChange: (application) => {
            const answers = application.answers
            const completed = new Set([
              ...(getValueViaPath<Array<string>>(answers, 'signedAssignees') ??
                []),
              ...(getValueViaPath<Array<string>>(
                answers,
                'rejectedAssignees',
              ) ?? []),
            ])
            const suffixes = [
              'assigneeInfo.name',
              'assigneeInfo.nationalId',
              'assigneeInfo.address',
              'assigneeInfo.postalCode',
              'assigneeInfo.city',
              'assigneeInfo.email',
              'assigneeInfo.phoneNumber',
            ]

            const paths: string[] = []
            for (const topKey of Object.keys(answers)) {
              if (
                getValueViaPath(answers, `${topKey}.assigneeInfo.name`) &&
                !completed.has(topKey)
              ) {
                suffixes.forEach((s) => paths.push(`${topKey}.${s}`))
              }
            }
            return paths
          },
        }),
        buildHiddenInput({
          id: 'wrongHome.shouldRefetchNationalRegistry',
          condition: shouldShowRefetchNationalRegistrySection,
          defaultValue: 'true',
        }),
      ],
    }),
  ],
})
