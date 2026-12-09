import { NO, YES } from '@island.is/application/core'
import { ExternalData, FormValue } from '@island.is/application/types'
import { RenewalType } from './constants'
import {
  answeredYesToAny,
  showsYesNeedsCertificate,
  answersHealthDeclaration,
  glassesMismatchQuestion,
  choosesRenewalType,
  declarationRequiresHealthCertificate,
  declarationScreenAsksForHealthCertificate,
  hasGlassesRemark,
  needsHealthCertificate,
  isRenewingWithHealthCertificate,
  mustRenewWithHealthCertificate,
  renewalScreenAsksForHealthCertificate,
  shouldClearHealthCertificate,
  usesDeclarationCertificateForRenewal,
} from './health'

const withRemarks = (codes: string[]) =>
  ({
    currentLicense: {
      data: { remarks: codes.map((code) => ({ code })) },
      date: new Date(),
      status: 'success',
    },
  } as unknown as ExternalData)

// A license with extended rights (aukin ökuréttindi), age from the registry.
const withExtendedRights = {
  nationalRegistry: { data: { age: 70 }, date: new Date(), status: 'success' },
  currentLicense: {
    data: {
      categories: [
        { nr: 'B', validToCode: 9 },
        { nr: 'C', validToCode: 9 },
      ],
      remarks: [],
    },
    date: new Date(),
    status: 'success',
  },
} as unknown as ExternalData

describe('renewal type', () => {
  const without = { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE }
  const withCert = { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE }

  it('is chosen only with extended rights', () => {
    expect(choosesRenewalType({}, withExtendedRights)).toBe(true)
    expect(choosesRenewalType({}, {})).toBe(false)
  })

  it('follows the choice with extended rights', () => {
    const ext = withExtendedRights
    expect(isRenewingWithHealthCertificate(without, ext)).toBe(false)
    expect(isRenewingWithHealthCertificate(withCert, ext)).toBe(true)
  })

  it('does not renew with a certificate before a choice is made', () => {
    expect(isRenewingWithHealthCertificate({}, withExtendedRights)).toBe(false)
  })

  it('renews without a certificate when there are no extended rights', () => {
    // A stored choice is ignored: the screen is not shown.
    expect(isRenewingWithHealthCertificate({}, {})).toBe(false)
    expect(isRenewingWithHealthCertificate(withCert, {})).toBe(false)
  })
})

describe('answersHealthDeclaration', () => {
  const aged = (age: string, renewalType?: RenewalType) => ({
    fakeData: { useFakeData: YES, age },
    ...(renewalType && { renewalType }),
  })

  it('is shown under 75 whichever renewal type is chosen', () => {
    expect(answersHealthDeclaration(aged('65'), {})).toBe(true)
    expect(
      answersHealthDeclaration(
        aged('70', RenewalType.WITHOUT_HEALTH_CERTIFICATE),
        {},
      ),
    ).toBe(true)
    expect(
      answersHealthDeclaration(
        aged('74', RenewalType.WITH_HEALTH_CERTIFICATE),
        {},
      ),
    ).toBe(true)
  })

  it('is skipped from 75', () => {
    expect(answersHealthDeclaration(aged('75'), {})).toBe(false)
    expect(
      answersHealthDeclaration(
        aged('80', RenewalType.WITHOUT_HEALTH_CERTIFICATE),
        {},
      ),
    ).toBe(false)
  })
})

describe('declarationScreenAsksForHealthCertificate', () => {
  const yesAnswer = { healthDeclaration: { hasDiabetes: YES } }

  it('asks on the declaration screen whatever the renewal type', () => {
    expect(
      declarationScreenAsksForHealthCertificate(yesAnswer, withRemarks([])),
    ).toBe(true)
    expect(
      declarationScreenAsksForHealthCertificate(
        { healthDeclaration: { hasDiabetes: NO } },
        withRemarks([]),
      ),
    ).toBe(false)
  })

  it('never asks from 75', () => {
    expect(
      declarationScreenAsksForHealthCertificate(
        { fakeData: { useFakeData: YES, age: '80' }, ...yesAnswer },
        withRemarks([]),
      ),
    ).toBe(false)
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
        withExtendedRights,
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

  it('follows the declaration before a renewal type is chosen', () => {
    expect(needsHealthCertificate(yesAnswer, withRemarks([]))).toBe(true)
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
    expect(needsHealthCertificate(aged('80'), {})).toBe(true)
  })

  it('keeps the chosen branch up to 74', () => {
    expect(mustRenewWithHealthCertificate(aged('74'), {})).toBe(false)
    expect(isRenewingWithHealthCertificate(aged('74'), {})).toBe(false)
    expect(needsHealthCertificate(aged('74'), {})).toBe(false)
  })

  it('reads the registry age when fake data is off', () => {
    const registry = (age: number) =>
      ({
        nationalRegistry: {
          data: { age },
          date: new Date(),
          status: 'success',
        },
      } as unknown as ExternalData)

    expect(mustRenewWithHealthCertificate({}, registry(76))).toBe(true)
    expect(mustRenewWithHealthCertificate({}, registry(70))).toBe(false)
  })
})

describe('hasGlassesRemark with incomplete registry data', () => {
  it('skips a remark without a code', () => {
    expect(
      hasGlassesRemark({
        currentLicense: {
          data: { remarks: [{ code: null }, { code: '01.06' }] },
          date: new Date(),
          status: 'success',
        },
      } as unknown as Parameters<typeof hasGlassesRemark>[0]),
    ).toBe(true)
  })
})

describe('glassesMismatchQuestion', () => {
  const answered = (
    usesContactGlasses?: string,
    hasReducedPeripheralVision?: string,
  ): FormValue => ({
    healthDeclaration: {
      ...(usesContactGlasses ? { usesContactGlasses } : {}),
      ...(hasReducedPeripheralVision ? { hasReducedPeripheralVision } : {}),
    },
  })

  it('is the first vision question that contradicts the license', () => {
    // No vision remark: a "yes" contradicts it.
    expect(glassesMismatchQuestion(answered(YES, YES), withRemarks([]))).toBe(
      'usesContactGlasses',
    )
    expect(glassesMismatchQuestion(answered(NO, YES), withRemarks([]))).toBe(
      'hasReducedPeripheralVision',
    )
    // Vision remark: a "no" contradicts it.
    expect(
      glassesMismatchQuestion(answered(YES, NO), withRemarks(['01'])),
    ).toBe('hasReducedPeripheralVision')
    expect(
      glassesMismatchQuestion(answered(NO, undefined), withRemarks(['01'])),
    ).toBe('usesContactGlasses')
  })

  it('is none when the answers match the license', () => {
    expect(
      glassesMismatchQuestion(answered(NO, NO), withRemarks([])),
    ).toBeUndefined()
    expect(
      glassesMismatchQuestion(answered(YES, YES), withRemarks(['01'])),
    ).toBeUndefined()
    expect(glassesMismatchQuestion({}, withRemarks([]))).toBeUndefined()
    expect(glassesMismatchQuestion({}, withRemarks(['01']))).toBeUndefined()
  })
})

describe('answeredYesToAny', () => {
  it('is true when a question is answered yes', () => {
    expect(answeredYesToAny({ healthDeclaration: { hasDiabetes: YES } })).toBe(
      true,
    )
    expect(answeredYesToAny({ healthDeclaration: { hasDiabetes: NO } })).toBe(
      false,
    )
    expect(answeredYesToAny({})).toBe(false)
  })
})

describe('showsYesNeedsCertificate', () => {
  const noRemark = withRemarks([])

  it('shows for any yes when there is no glasses warning', () => {
    expect(
      showsYesNeedsCertificate(
        { healthDeclaration: { hasDiabetes: YES } },
        noRemark,
      ),
    ).toBe(true)
    expect(
      showsYesNeedsCertificate(
        { healthDeclaration: { hasDiabetes: NO } },
        noRemark,
      ),
    ).toBe(false)
  })

  it('is skipped whenever the glasses warning shows', () => {
    // No remark: "yes" to glasses is a mismatch, so the glasses warning shows.
    expect(
      showsYesNeedsCertificate(
        { healthDeclaration: { usesContactGlasses: YES, hasDiabetes: NO } },
        noRemark,
      ),
    ).toBe(false)
    expect(
      showsYesNeedsCertificate(
        { healthDeclaration: { usesContactGlasses: YES, hasDiabetes: YES } },
        noRemark,
      ),
    ).toBe(false)
  })
})

describe('shouldClearHealthCertificate', () => {
  const file = { name: 'vottord.pdf', key: 'k' }
  const without = { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE }
  const withCert = { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE }
  const yesAnswer = { healthDeclaration: { hasDiabetes: YES } }

  it('leaves an untouched upload alone', () => {
    expect(shouldClearHealthCertificate(without, withExtendedRights)).toBe(
      false,
    )
  })

  it('clears an empty list, even when a certificate is needed', () => {
    // Continue without a file on "with", then a switch to "without".
    expect(
      shouldClearHealthCertificate(
        { ...without, healthCertificate: [] },
        withExtendedRights,
      ),
    ).toBe(true)
    expect(
      shouldClearHealthCertificate(
        { ...without, ...yesAnswer, healthCertificate: [] },
        withExtendedRights,
      ),
    ).toBe(true)
  })

  it('clears a file nothing asks for any more', () => {
    expect(
      shouldClearHealthCertificate(
        { ...without, healthCertificate: [file] },
        withExtendedRights,
      ),
    ).toBe(true)
  })

  it('keeps a file the health declaration or the choice asks for', () => {
    expect(
      shouldClearHealthCertificate(
        { ...without, ...yesAnswer, healthCertificate: [file] },
        withExtendedRights,
      ),
    ).toBe(false)
    expect(
      shouldClearHealthCertificate(
        { ...withCert, healthCertificate: [file] },
        withExtendedRights,
      ),
    ).toBe(false)
  })
})

describe('certificate on the renewal type screen', () => {
  const withCert = { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE }
  const without = { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE }
  const yesAnswer = { healthDeclaration: { hasDiabetes: YES } }

  it('asks for one when "with" is chosen and the declaration did not', () => {
    expect(
      renewalScreenAsksForHealthCertificate(withCert, withExtendedRights),
    ).toBe(true)
    expect(
      usesDeclarationCertificateForRenewal(withCert, withExtendedRights),
    ).toBe(false)
  })

  it('uses the declaration certificate instead of asking again', () => {
    const answers = { ...withCert, ...yesAnswer }
    expect(
      renewalScreenAsksForHealthCertificate(answers, withExtendedRights),
    ).toBe(false)
    expect(
      usesDeclarationCertificateForRenewal(answers, withExtendedRights),
    ).toBe(true)
  })

  it('says nothing about a certificate on "without"', () => {
    const answers = { ...without, ...yesAnswer }
    expect(
      renewalScreenAsksForHealthCertificate(answers, withExtendedRights),
    ).toBe(false)
    expect(
      usesDeclarationCertificateForRenewal(answers, withExtendedRights),
    ).toBe(false)
  })
})
