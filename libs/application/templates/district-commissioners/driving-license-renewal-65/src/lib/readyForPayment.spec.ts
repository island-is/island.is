import { NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { Pickup, RenewalType, RLS_QUALITY_PHOTO } from './constants'
import { healthDeclarationQuestions } from './health'
import {
  hasHealthCertificateIfNeeded,
  isReadyForPayment,
} from './readyForPayment'

const externalData = (age = 70, extendedRights = false): ExternalData =>
  ({
    nationalRegistry: { data: { age }, date: new Date(), status: 'success' },
    currentLicense: {
      data: {
        currentLicense: 'B',
        categories: [
          { nr: 'B', validToCode: 9 },
          ...(extendedRights ? [{ nr: 'C', validToCode: 9 }] : []),
        ],
        remarks: [],
      },
      date: new Date(),
      status: 'success',
    },
    canApplyForRenewal65: {
      data: {
        result: true,
        errorCode: null,
        messageIs: null,
        messageEn: null,
      },
      date: new Date(),
      status: 'success',
    },
    allPhotosFromThjodskra: {
      data: {
        images: [
          {
            biometricId: 'photo-1',
            content: '',
            contentSpecification: 'FACIAL',
          },
        ],
      },
      date: new Date(),
      status: 'success',
    },
  } as unknown as ExternalData)

const allNo = Object.fromEntries(
  healthDeclarationQuestions.map((question) => [question, NO]),
)

const complete: FormValue = {
  email: 'a@b.is',
  phone: '5555555',
  selectLicensePhoto: 'photo-1',
  renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
  healthDeclaration: allNo,
  delivery: { deliveryMethod: Pickup.POST },
}

const file = [{ name: 'vottord.pdf', key: 'k' }]

describe('isReadyForPayment', () => {
  it('accepts a complete application without a certificate', () => {
    expect(isReadyForPayment(complete, externalData())).toBe(true)
  })

  it('rejects an ineligible applicant', () => {
    expect(isReadyForPayment(complete, externalData(60))).toBe(false)
  })

  it.each(['email', 'phone', 'selectLicensePhoto', 'delivery'])(
    'rejects when %s is missing',
    (key) => {
      const answers = { ...complete }
      delete answers[key]
      expect(isReadyForPayment(answers, externalData())).toBe(false)
    },
  )

  it('requires a renewal type only with extended rights', () => {
    const { renewalType, ...rest } = complete
    expect(isReadyForPayment(rest, externalData(70, true))).toBe(false)
    expect(isReadyForPayment(complete, externalData(70, true))).toBe(true)
    expect(isReadyForPayment(rest, externalData())).toBe(true)
  })

  it('rejects a photo that is not one of the applicant’s photos', () => {
    expect(
      isReadyForPayment(
        { ...complete, selectLicensePhoto: 'someone-else' },
        externalData(),
      ),
    ).toBe(false)
    expect(
      isReadyForPayment(
        { ...complete, selectLicensePhoto: RLS_QUALITY_PHOTO },
        externalData(),
      ),
    ).toBe(false)
  })

  it('rejects an unanswered health declaration', () => {
    expect(
      isReadyForPayment(
        { ...complete, healthDeclaration: { hasDiabetes: NO } },
        externalData(),
      ),
    ).toBe(false)
  })

  it('rejects district pickup without a jurisdiction', () => {
    expect(
      isReadyForPayment(
        { ...complete, delivery: { deliveryMethod: Pickup.DISTRICT } },
        externalData(),
      ),
    ).toBe(false)
    expect(
      isReadyForPayment(
        {
          ...complete,
          delivery: { deliveryMethod: Pickup.DISTRICT, jurisdiction: '1' },
        },
        externalData(),
      ),
    ).toBe(true)
  })

  it('requires a certificate when renewing with one', () => {
    const withCert = {
      ...complete,
      renewalType: RenewalType.WITH_HEALTH_CERTIFICATE,
    }
    expect(isReadyForPayment(withCert, externalData(70, true))).toBe(false)
    expect(
      isReadyForPayment(
        { ...withCert, healthCertificate: [] },
        externalData(70, true),
      ),
    ).toBe(false)
    expect(
      isReadyForPayment(
        { ...withCert, healthCertificate: file },
        externalData(70, true),
      ),
    ).toBe(true)
  })

  it('requires a certificate when the declaration asks for one', () => {
    const yes = {
      ...complete,
      healthDeclaration: { ...allNo, hasDiabetes: YES },
    }
    expect(hasHealthCertificateIfNeeded(yes, externalData())).toBe(false)
    expect(
      isReadyForPayment({ ...yes, healthCertificate: file }, externalData()),
    ).toBe(true)
  })

  it('requires the health declaration under 75 when renewing with a certificate', () => {
    const answers: FormValue = {
      ...complete,
      renewalType: RenewalType.WITH_HEALTH_CERTIFICATE,
      healthCertificate: file,
    }
    const { healthDeclaration, ...withCert } = answers
    expect(isReadyForPayment(withCert, externalData(70, true))).toBe(false)
    expect(
      isReadyForPayment(
        { ...withCert, healthDeclaration },
        externalData(70, true),
      ),
    ).toBe(true)
  })

  it('requires a certificate from 75 without a renewal type', () => {
    const { renewalType, healthDeclaration, ...rest } = complete
    expect(isReadyForPayment(rest, externalData(76))).toBe(false)
    expect(
      isReadyForPayment({ ...rest, healthCertificate: file }, externalData(76)),
    ).toBe(true)
  })
})
