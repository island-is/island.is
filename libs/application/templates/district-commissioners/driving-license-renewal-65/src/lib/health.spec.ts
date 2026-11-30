import { NO, YES } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'
import { RenewalType } from './constants'
import {
  declarationRequiresHealthCertificate,
  hasGlassesRemark,
  needsHealthCertificate,
  hasVisionMismatch,
  isRenewingWithHealthCertificate,
  mustRenewWithHealthCertificate,
  isRenewingWithoutHealthCertificate,
} from './health'

const withRemarks = (codes: string[]) =>
  (({
    currentLicense: {
      data: { remarks: codes.map((code) => ({ code })) },
      date: new Date(),
      status: 'success',
    },
  } as unknown) as ExternalData)

describe('renewal type', () => {
  it('picks exactly one branch', () => {
    const without = { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE }
    const withCert = { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE }

    expect(isRenewingWithoutHealthCertificate(without, {})).toBe(true)
    expect(isRenewingWithHealthCertificate(without, {})).toBe(false)
    expect(isRenewingWithoutHealthCertificate(withCert, {})).toBe(false)
    expect(isRenewingWithHealthCertificate(withCert, {})).toBe(true)
  })

  it('picks neither branch before a choice is made', () => {
    expect(isRenewingWithoutHealthCertificate({}, {})).toBe(false)
    expect(isRenewingWithHealthCertificate({}, {})).toBe(false)
  })
})

describe('hasGlassesRemark', () => {
  it('finds a vision remark with or without a sub-code', () => {
    expect(hasGlassesRemark(withRemarks(['01']))).toBe(true)
    expect(hasGlassesRemark(withRemarks(['03.01', '01.06']))).toBe(true)
  })

  it('ignores other remarks and a missing license', () => {
    expect(hasGlassesRemark(withRemarks(['02', '10']))).toBe(false)
    expect(hasGlassesRemark({})).toBe(false)
  })
})

describe('hasVisionMismatch', () => {
  it('flags a "no" when the license has a vision remark', () => {
    expect(hasVisionMismatch(true, NO, undefined)).toBe(true)
    expect(hasVisionMismatch(true, YES, NO)).toBe(true)
  })

  it('flags a "yes" when the license has no vision remark', () => {
    expect(hasVisionMismatch(false, YES, undefined)).toBe(true)
    expect(hasVisionMismatch(false, NO, YES)).toBe(true)
  })

  it('passes answers that match the license, and unanswered questions', () => {
    expect(hasVisionMismatch(true, YES, YES)).toBe(false)
    expect(hasVisionMismatch(false, NO, NO)).toBe(false)
    expect(hasVisionMismatch(true, undefined, undefined)).toBe(false)
  })
})

describe('declarationRequiresHealthCertificate', () => {
  it('asks for a certificate when any question is answered yes', () => {
    expect(
      declarationRequiresHealthCertificate(
        { healthDeclaration: { usesContactGlasses: NO, hasDiabetes: YES } },
        withRemarks([]),
      ),
    ).toBe(true)
  })

  it('asks for a certificate when the license has a vision remark', () => {
    expect(
      declarationRequiresHealthCertificate(
        { healthDeclaration: { usesContactGlasses: NO } },
        withRemarks(['01.06']),
      ),
    ).toBe(true)
  })

  it('does not ask when every answer is no and there is no vision remark', () => {
    expect(
      declarationRequiresHealthCertificate(
        {
          healthDeclaration: {
            usesContactGlasses: NO,
            hasDiabetes: NO,
            contactGlassesMismatch: false,
          },
        },
        withRemarks(['02']),
      ),
    ).toBe(false)
    expect(declarationRequiresHealthCertificate({}, withRemarks([]))).toBe(
      false,
    )
  })
})

describe('needsHealthCertificate', () => {
  const yesAnswer = { healthDeclaration: { hasDiabetes: YES } }

  it('always needs one when renewing with a certificate', () => {
    expect(
      needsHealthCertificate(
        { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE },
        withRemarks([]),
      ),
    ).toBe(true)
  })

  it('follows the declaration when renewing without a certificate', () => {
    expect(
      needsHealthCertificate(
        { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE, ...yesAnswer },
        withRemarks([]),
      ),
    ).toBe(true)
    expect(
      needsHealthCertificate(
        {
          renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
          healthDeclaration: { hasDiabetes: NO },
        },
        withRemarks([]),
      ),
    ).toBe(false)
  })

  it('ignores stale declaration answers before a choice is made', () => {
    expect(needsHealthCertificate(yesAnswer, withRemarks([]))).toBe(false)
  })
})

describe('75 and over', () => {
  const aged = (age: string) => ({
    fakeData: { useFakeData: YES, age },
    renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE,
    healthDeclaration: { hasDiabetes: NO },
  })

  it('always renews with a certificate from 75, whatever was chosen', () => {
    expect(mustRenewWithHealthCertificate(aged('75'), {})).toBe(true)
    expect(isRenewingWithHealthCertificate(aged('80'), {})).toBe(true)
    expect(isRenewingWithoutHealthCertificate(aged('80'), {})).toBe(false)
    expect(needsHealthCertificate(aged('80'), {})).toBe(true)
  })

  it('keeps the chosen branch up to 74', () => {
    expect(mustRenewWithHealthCertificate(aged('74'), {})).toBe(false)
    expect(isRenewingWithoutHealthCertificate(aged('74'), {})).toBe(true)
    expect(needsHealthCertificate(aged('74'), {})).toBe(false)
  })

  it('reads the registry age when fake data is off', () => {
    const registry = (age: number) =>
      (({
        nationalRegistry: {
          data: { age },
          date: new Date(),
          status: 'success',
        },
      } as unknown) as ExternalData)

    expect(mustRenewWithHealthCertificate({}, registry(76))).toBe(true)
    expect(mustRenewWithHealthCertificate({}, registry(70))).toBe(false)
  })
})

describe('hasGlassesRemark with incomplete registry data', () => {
  it('skips a remark without a code', () => {
    expect(
      hasGlassesRemark(({
        currentLicense: {
          data: { remarks: [{ code: null }, { code: '01.06' }] },
          date: new Date(),
          status: 'success',
        },
      } as unknown) as Parameters<typeof hasGlassesRemark>[0]),
    ).toBe(true)
  })
})
