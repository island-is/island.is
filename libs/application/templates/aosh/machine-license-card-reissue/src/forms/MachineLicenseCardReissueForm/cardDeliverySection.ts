import {
  buildMultiField,
  buildRadioField,
  buildSection,
  buildSelectField,
  buildTextField,
  getValueViaPath,
} from '@island.is/application/core'
import { Application, FormValue } from '@island.is/application/types'
import { postalCodes } from '@island.is/shared/utils'
import { cardDelivery } from '../../lib/messages'
import { AddressDeliveryType } from '../../utils/constants'
import { getLegalDomicileAddress } from '../../utils'

const isOtherAddress = (answers: FormValue) =>
  getValueViaPath<AddressDeliveryType>(answers, 'cardDelivery.type') ===
  AddressDeliveryType.OTHER

export const cardDeliverySection = buildSection({
  id: 'cardDeliverySection',
  title: cardDelivery.general.sectionTitle,
  children: [
    buildMultiField({
      id: 'cardDeliveryMultiField',
      title: cardDelivery.general.pageTitle,
      description: cardDelivery.general.description,
      children: [
        buildRadioField({
          id: 'cardDelivery.type',
          required: true,
          clearOnChange: [
            'cardDelivery.address',
            'cardDelivery.postalCode',
            'cardDelivery.recipient',
          ],
          options: (application: Application) => {
            const address = getLegalDomicileAddress(application.externalData)
            return [
              {
                value: AddressDeliveryType.CURRENT,
                label: address
                  ? {
                      ...cardDelivery.labels.currentAddress,
                      values: { address },
                    }
                  : cardDelivery.labels.currentAddressNoAddress,
                disabled: !address,
              },
              {
                value: AddressDeliveryType.OTHER,
                label: cardDelivery.labels.otherAddress,
              },
            ]
          },
        }),
        buildTextField({
          id: 'cardDelivery.address',
          title: cardDelivery.labels.address,
          width: 'half',
          required: true,
          condition: isOtherAddress,
        }),
        buildSelectField({
          id: 'cardDelivery.postalCode',
          title: cardDelivery.labels.postalCode,
          width: 'half',
          required: true,
          options: postalCodes.map((code) => ({
            value: `${code}`,
            label: `${code}`,
          })),
          condition: isOtherAddress,
        }),
        buildTextField({
          id: 'cardDelivery.recipient',
          title: cardDelivery.labels.recipient,
          condition: isOtherAddress,
        }),
      ],
    }),
  ],
})
