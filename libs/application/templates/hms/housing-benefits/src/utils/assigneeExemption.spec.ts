import { BffUser } from '@island.is/shared/types'
import { Application, Field, MultiField } from '@island.is/application/types'
import { dataSchema } from '../lib/dataSchema'
import { personalInformationSection } from '../forms/assigneeApprovalState/assigneeDraftForm/personalInformationSection'
import * as m from '../lib/messages'
import {
  canAssigneeProceed,
  getAssigneeSubmittableExemptionReason,
  shouldShowRefetchNationalRegistrySection,
} from './conditions'
import { assigneeAddressMatchOverviewItems } from './getOverviewItems'
import {
  getAssigneeExemptionReason,
  isAssigneeExemptionRequested,
} from './utils'

const MEMBER_ID = '0101304929'
const user = { profile: { nationalId: MEMBER_ID } } as BffUser

const withWrongHome = (wrongHome: Record<string, unknown>) => ({
  [MEMBER_ID]: { wrongHome },
})

describe('household member legal domicile exemption', () => {
  describe('isAssigneeExemptionRequested / getAssigneeExemptionReason', () => {
    it('reads the member’s own bucket, not the applicant’s root answers', () => {
      const answers = { legalDomicileOption: 'exemption' }
      expect(isAssigneeExemptionRequested(answers, user)).toBe(false)
    })

    it('returns the reason only when the exemption option is selected', () => {
      expect(
        getAssigneeExemptionReason(
          withWrongHome({
            legalDomicileOption: 'exemption',
            exemptionReason: 'work',
          }),
          user,
        ),
      ).toBe('work')
      expect(
        getAssigneeExemptionReason(
          withWrongHome({
            legalDomicileOption: 'nationalRegistry',
            exemptionReason: 'work',
          }),
          user,
        ),
      ).toBeUndefined()
    })
  })

  describe('canAssigneeProceed', () => {
    it('blocks a member whose address does not match and who has not applied for an exemption', () => {
      expect(canAssigneeProceed({}, {}, user)).toBe(false)
    })

    it('lets a member with a mismatched address continue after choosing an exemption', () => {
      expect(
        canAssigneeProceed(
          withWrongHome({ legalDomicileOption: 'exemption' }),
          {},
          user,
        ),
      ).toBe(true)
    })
  })

  describe('shouldShowRefetchNationalRegistrySection', () => {
    it('is hidden when the member chose an exemption, even with the checkbox still checked', () => {
      expect(
        shouldShowRefetchNationalRegistrySection(
          withWrongHome({
            legalDomicileOption: 'exemption',
            addressUpdated: ['confirmed'],
          }),
          {},
          user,
        ),
      ).toBe(false)
    })

    it('is shown when the member confirmed an address update and the address still does not match', () => {
      expect(
        shouldShowRefetchNationalRegistrySection(
          withWrongHome({
            legalDomicileOption: 'nationalRegistry',
            addressUpdated: ['confirmed'],
          }),
          {},
          user,
        ),
      ).toBe(true)
    })
  })

  describe('dataSchema', () => {
    const reasonIssue = (answers: Record<string, unknown>) => {
      const result = dataSchema.safeParse(answers)
      if (result.success) return undefined
      return result.error.issues.find(
        (issue) =>
          issue.path.join('.') === `${MEMBER_ID}.wrongHome.exemptionReason`,
      )
    }

    it('requires a reason when a member applies for an exemption', () => {
      const issue = reasonIssue(
        withWrongHome({ legalDomicileOption: 'exemption' }),
      )
      expect(issue).toBeDefined()
      expect((issue as { params?: unknown }).params).toEqual(
        m.draftMessages.exemptionSection.validationReasonRequired,
      )
    })

    it('accepts a valid reason', () => {
      expect(
        reasonIssue(
          withWrongHome({
            legalDomicileOption: 'exemption',
            exemptionReason: 'housing',
          }),
        ),
      ).toBeUndefined()
    })

    it('does not require a reason when the member chose the national registry option', () => {
      expect(
        reasonIssue(withWrongHome({ legalDomicileOption: 'nationalRegistry' })),
      ).toBeUndefined()
    })

    const removedRow = {
      nationalIdWithName: { nationalId: '010130-4929', name: 'Member' },
      isRemoved: true,
    }
    const activeRow = {
      nationalIdWithName: { nationalId: MEMBER_ID, name: 'Member' },
    }

    it('skips the bucket of a removed household member', () => {
      expect(
        reasonIssue({
          ...withWrongHome({ legalDomicileOption: 'exemption' }),
          householdMembersTableRepeater: [removedRow],
        }),
      ).toBeUndefined()
    })

    it('still validates a member who was removed and then re-added', () => {
      expect(
        reasonIssue({
          ...withWrongHome({ legalDomicileOption: 'exemption' }),
          householdMembersTableRepeater: [removedRow, activeRow],
        }),
      ).toBeDefined()
    })
  })

  describe('getAssigneeSubmittableExemptionReason', () => {
    const lease = {
      getRentalAgreements: {
        status: 'success',
        data: [
          {
            contractId: 1,
            contractProperty: [
              { streetAndHouseNumber: 'Funafold 31', postalCode: 112 },
            ],
          },
        ],
      },
    }
    const registry = (streetAddress: string, postalCode: string) => ({
      [`${MEMBER_ID}_assigneeNationalRegistry`]: {
        status: 'success',
        data: { address: { streetAddress, postalCode } },
      },
    })
    const answers = {
      rentalAgreement: { answer: '1' },
      ...withWrongHome({
        legalDomicileOption: 'exemption',
        exemptionReason: 'work',
      }),
    }

    it('returns the reason while the member address does not match the lease', () => {
      expect(
        getAssigneeSubmittableExemptionReason(
          answers,
          { ...lease, ...registry('Önnur gata 1', '101') } as never,
          MEMBER_ID,
        ),
      ).toBe('work')
    })

    it('drops the reason once the address matches and the wrong-home section is hidden', () => {
      expect(
        getAssigneeSubmittableExemptionReason(
          answers,
          { ...lease, ...registry('Funafold 31', '112') } as never,
          MEMBER_ID,
        ),
      ).toBeUndefined()
    })
  })

  describe('assigneeAddressMatchOverviewItems', () => {
    it('shows the exemption reason for a member who applied for an exemption', () => {
      const items = assigneeAddressMatchOverviewItems(
        withWrongHome({
          legalDomicileOption: 'exemption',
          exemptionReason: 'studies',
        }),
        {},
        MEMBER_ID,
      )
      expect(items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            keyText: m.draftMessages.overviewSection.exemptionReason,
            valueText: m.draftMessages.exemptionSection.checkboxLabelStudies,
          }),
        ]),
      )
    })

    it('keeps the plain address status when no exemption was requested', () => {
      const items = assigneeAddressMatchOverviewItems({}, {}, MEMBER_ID)
      expect(items).toHaveLength(1)
      expect(items[0].keyText).toBe(m.assigneeDraftOverview.addressMatchStatus)
    })
  })

  describe('clearing a stale exemption once the address matches', () => {
    const multiField = personalInformationSection.children[0] as MultiField
    const resolveId = (field: Field) =>
      typeof field.id === 'function'
        ? (field.id as (a: Application, u: BffUser) => string)(
            {} as Application,
            user,
          )
        : field.id
    const clearingFields = multiField.children.filter((field) =>
      [
        `${MEMBER_ID}.wrongHome.legalDomicileOption`,
        `${MEMBER_ID}.wrongHome.exemptionReason`,
      ].includes(resolveId(field)),
    )
    const lease = {
      getRentalAgreements: {
        status: 'success',
        data: [
          {
            contractId: 1,
            contractProperty: [
              { streetAndHouseNumber: 'Funafold 31', postalCode: 112 },
            ],
          },
        ],
      },
    }
    const registry = (streetAddress: string, postalCode: string) => ({
      [`${MEMBER_ID}_assigneeNationalRegistry`]: {
        status: 'success',
        data: { address: { streetAddress, postalCode } },
      },
    })
    const answers = { rentalAgreement: { answer: '1' } }
    const runCondition = (field: Field, externalData: unknown) =>
      (
        field.condition as (
          a: unknown,
          e: unknown,
          u: BffUser | null,
        ) => boolean
      )(answers, externalData, user)

    it('has hidden inputs that reset the member exemption answers to empty', () => {
      expect(clearingFields).toHaveLength(2)
      clearingFields.forEach((field) => {
        expect(field.type).toBe('HIDDEN_INPUT')
        expect((field as { defaultValue?: unknown }).defaultValue).toBe('')
      })
    })

    it('clears only when the member address matches the lease', () => {
      clearingFields.forEach((field) => {
        expect(
          runCondition(field, { ...lease, ...registry('Funafold 31', '112') }),
        ).toBe(true)
        expect(
          runCondition(field, { ...lease, ...registry('Önnur gata 1', '101') }),
        ).toBe(false)
      })
    })

    it('the cleared values pass validation', () => {
      const result = dataSchema.safeParse(
        withWrongHome({ legalDomicileOption: '', exemptionReason: '' }),
      )
      const issue = result.success
        ? undefined
        : result.error.issues.find((i) => i.path[0] === MEMBER_ID)
      expect(issue).toBeUndefined()
    })
  })
})
