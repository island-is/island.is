import { NO, YES } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'
import { RenewalType } from './constants'
import { m } from './messages'
import { healthDeclarationQuestions } from './health'
import {
  healthDeclarationOverview,
  renewalOverview,
  rightsRenewedOverview,
} from './overview'

const license = (categories: string[], remarks: string[] = []) =>
  ({
    nationalRegistry: {
      data: { age: 70 },
      date: new Date(),
      status: 'success',
    },
    currentLicense: {
      data: {
        categories: categories.map((nr) => ({ nr, validToCode: 9 })),
        remarks: remarks.map((code) => ({ code })),
      },
      date: new Date(),
      status: 'success',
    },
  } as unknown as ExternalData)

const generalOnly = license(['B'])
const withExtendedRights = license(['B', 'C'])

const declaration = (overrides: Record<string, string> = {}) => ({
  healthDeclaration: {
    ...Object.fromEntries(healthDeclarationQuestions.map((q) => [q, NO])),
    ...overrides,
  },
})
const allNo = declaration()
const oneYes = declaration({ hasDiabetes: YES })
const without = { renewalType: RenewalType.WITHOUT_HEALTH_CERTIFICATE }
const withCert = { renewalType: RenewalType.WITH_HEALTH_CERTIFICATE }

describe('healthDeclarationOverview', () => {
  it('says when not every question is answered', () => {
    expect(
      healthDeclarationOverview(
        { healthDeclaration: { hasDiabetes: NO } },
        generalOnly,
      ),
    ).toBe(m.overviewHealthDeclarationIncomplete)
  })

  it('says whether the answers ask for a certificate', () => {
    expect(healthDeclarationOverview(allNo, generalOnly)).toBe(
      m.overviewHealthDeclarationAnswered,
    )
    expect(healthDeclarationOverview(oneYes, generalOnly)).toBe(
      m.overviewHealthDeclarationNeedsCertificate,
    )
  })
})

describe('renewalOverview', () => {
  it('says no certificate when none is sent', () => {
    expect(renewalOverview(allNo, generalOnly)).toBe(
      m.overviewRenewalWithoutCertificate,
    )
    expect(renewalOverview({ ...allNo, ...without }, withExtendedRights)).toBe(
      m.overviewRenewalWithoutCertificate,
    )
  })

  it('names the health declaration when it asks for the certificate', () => {
    expect(renewalOverview(oneYes, generalOnly)).toBe(
      m.overviewRenewalCertificateForDeclaration,
    )
    expect(renewalOverview({ ...oneYes, ...without }, withExtendedRights)).toBe(
      m.overviewRenewalCertificateForDeclaration,
    )
  })

  it('follows the choice to renew with a certificate', () => {
    expect(renewalOverview({ ...allNo, ...withCert }, withExtendedRights)).toBe(
      m.overviewRenewalWithCertificate,
    )
  })

  it('names the age rule from 75', () => {
    expect(
      renewalOverview(
        { fakeData: { useFakeData: YES, age: '80' } },
        withExtendedRights,
      ),
    ).toBe(m.overviewRenewalRequiredByAge)
  })
})

describe('rightsRenewedOverview', () => {
  it('keeps extended rights only when renewing with a certificate', () => {
    expect(rightsRenewedOverview(withCert, withExtendedRights)).toBe(
      m.overviewRightsGeneralAndExtended,
    )
    expect(rightsRenewedOverview(without, withExtendedRights)).toBe(
      m.overviewRightsGeneralOnly,
    )
    // A certificate sent for the health declaration does not keep them.
    expect(
      rightsRenewedOverview({ ...oneYes, ...without }, withExtendedRights),
    ).toBe(m.overviewRightsGeneralOnly)
  })
})
