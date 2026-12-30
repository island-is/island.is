import {
  buildMultiField,
  buildRadioField,
  buildSection,
  buildSelectField,
  buildTextField,
  coreMessages,
  NO,
  YES,
} from '@island.is/application/core'
import { postalCodes } from '@island.is/shared/utils'
import { license } from '../../lib/messages'
import { isOtherAddress, wantsPlasticCard } from '../../utils/conditions'
import { DeliveryMethod } from '../../utils/constants'
import {
  getLegalDomicile,
  hasDeliverableLegalDomicile,
} from '../../utils/address'

export const licenseSection = buildSection({
  id: 'licenseSection',
  title: license.general.sectionTitle,
  children: [
    buildMultiField({
      id: 'license',
      title: license.general.title,
      description: license.general.description,
      children: [
        buildRadioField({
          id: 'license.plasticCard',
          title: license.labels.plasticCard,
          width: 'half',
          required: true,
          clearOnChange: [
            'license.deliveryMethod',
            'license.address',
            'license.postalCode',
            'license.recipient',
          ],
          options: [
            { value: YES, label: coreMessages.radioYes },
            { value: NO, label: coreMessages.radioNo },
          ],
        }),
        buildRadioField({
          id: 'license.deliveryMethod',
          title: license.labels.deliveryMethod,
          marginTop: 4,
          required: true,
          condition: wantsPlasticCard,
          clearOnChange: [
            'license.address',
            'license.postalCode',
            'license.recipient',
          ],
          options: (application) => {
            const isDeliverable = hasDeliverableLegalDomicile(
              application.externalData,
            )

            return [
              {
                value: DeliveryMethod.LEGAL_DOMICILE,
                label: isDeliverable
                  ? {
                      ...license.labels.legalDomicile,
                      values: {
                        address: getLegalDomicile(application.externalData),
                      },
                    }
                  : license.labels.legalDomicileUnavailable,
                subLabel: isDeliverable
                  ? undefined
                  : license.labels.legalDomicileUnavailableSubLabel,
                disabled: !isDeliverable,
              },
              {
                value: DeliveryMethod.OTHER_ADDRESS,
                label: license.labels.otherAddress,
              },
            ]
          },
        }),
        buildTextField({
          id: 'license.address',
          title: license.labels.address,
          width: 'half',
          required: true,
          condition: isOtherAddress,
        }),
        buildSelectField({
          id: 'license.postalCode',
          title: license.labels.postalCode,
          width: 'half',
          required: true,
          condition: isOtherAddress,
          options: postalCodes.map((code) => ({
            value: `${code}`,
            label: `${code}`,
          })),
        }),
        buildTextField({
          id: 'license.recipient',
          title: license.labels.recipient,
          condition: isOtherAddress,
        }),
      ],
    }),
  ],
})
