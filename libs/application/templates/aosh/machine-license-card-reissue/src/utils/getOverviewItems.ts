import { getValueViaPath } from '@island.is/application/core'
import {
  ExternalData,
  FormValue,
  KeyValueItem,
} from '@island.is/application/types'
import { format as formatKennitala } from 'kennitala'
import { formatNumber } from 'libphonenumber-js'
import { MessageDescriptor } from 'react-intl'
import { ApplicantAnswers, CardDeliveryAnswers } from '../lib/dataSchema'
import { overview } from '../lib/messages'
import { AddressDeliveryType } from './constants'
import { getLegalDomicileAddress } from './getAddressString'

const withValue = (message: MessageDescriptor, value?: string) => ({
  ...message,
  values: { value: value ?? '' },
})

export const getApplicantOverviewItems = (
  answers: FormValue,
): Array<KeyValueItem> => {
  const applicant = getValueViaPath<ApplicantAnswers>(answers, 'applicant')

  const nationalId = formatKennitala(applicant?.nationalId ?? '')
  const address = [
    applicant?.address,
    `${applicant?.postalCode ?? ''} ${applicant?.city ?? ''}`.trim(),
  ]
    .filter(Boolean)
    .join(', ')
  const phoneNumber = formatNumber(
    applicant?.phoneNumber ?? '',
    'IS',
    'INTERNATIONAL',
  )

  return [
    {
      width: 'full',
      keyText: overview.applicant.title,
      valueText: [
        withValue(overview.applicant.name, applicant?.name),
        withValue(overview.applicant.nationalId, nationalId),
        withValue(overview.applicant.address, address),
        withValue(overview.applicant.email, applicant?.email),
        withValue(overview.applicant.phone, phoneNumber),
      ],
    },
  ]
}

export const getCardDeliveryOverviewItems = (
  answers: FormValue,
  externalData: ExternalData,
): Array<KeyValueItem> => {
  const cardDelivery = getValueViaPath<CardDeliveryAnswers>(
    answers,
    'cardDelivery',
  )

  if (cardDelivery?.type === AddressDeliveryType.OTHER) {
    const address = [cardDelivery.address, cardDelivery.postalCode]
      .filter(Boolean)
      .join(', ')
    const recipient = cardDelivery.recipient

    return [
      {
        width: 'full',
        keyText: overview.cardDelivery.title,
        valueText: [
          withValue(overview.cardDelivery.otherAddress, address),
          ...(recipient
            ? [withValue(overview.cardDelivery.recipient, recipient)]
            : []),
        ],
      },
    ]
  }

  return [
    {
      width: 'full',
      keyText: overview.cardDelivery.title,
      valueText: withValue(
        overview.cardDelivery.currentAddress,
        getLegalDomicileAddress(externalData),
      ),
    },
  ]
}
