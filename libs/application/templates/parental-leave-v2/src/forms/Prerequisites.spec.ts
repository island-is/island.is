import {
  Application,
  Field,
  FormNode,
  HiddenInputWithWatchedValueField,
} from '@island.is/application/types'
import { YES } from '@island.is/application/core'
import { CHILD_NOT_IN_DATA, ParentalRelations } from '../constants'
import { PrerequisitesForm } from './Prerequisites'

const findNode = (node: FormNode, id: string): FormNode | undefined => {
  if ((node as Field).id === id) return node
  for (const child of (node as { children?: FormNode[] }).children ?? []) {
    const found = findNode(child, id)
    if (found) return found
  }
  return undefined
}

const screenChildren = (screenId: string) =>
  (findNode(PrerequisitesForm, screenId) as { children?: FormNode[] })
    ?.children ?? []

const isAskedOn = (screenId: string) =>
  screenChildren(screenId)
    .filter((child) => (child as Field).id === 'multipleBirths.isAsked')
    .pop() as HiddenInputWithWatchedValueField | undefined

// A child the applicant already has a leave for: the question is prefilled
// from VMST and never shown again.
const CHILD_WITH_LEAVE = {
  expectedDateOfBirth: '2027-04-13',
  parentalRelation: ParentalRelations.primary,
  vmstApplicationId: '6b44e738-a278-44a6-8ac8-ff24e9d6e956',
}

const CHILD_WITHOUT_LEAVE = {
  expectedDateOfBirth: '2027-02-02',
  parentalRelation: ParentalRelations.primary,
}

const CHILD_AS_SECONDARY_PARENT = {
  expectedDateOfBirth: '2027-06-05',
  parentalRelation: ParentalRelations.secondary,
}

const application = ({
  answers: {},
  externalData: {
    children: {
      data: {
        children: [
          CHILD_WITH_LEAVE,
          CHILD_WITHOUT_LEAVE,
          CHILD_AS_SECONDARY_PARENT,
        ],
      },
      date: new Date(),
      status: 'success',
    },
  },
} as unknown) as Application

describe('PrerequisitesForm', () => {
  // The flag tells the schema the question was shown, so it has to follow the
  // same rule the question itself does. It used to be set for every child, and
  // the update that picked a child the question is not shown for was refused
  // for an answer the applicant had no screen to give.
  describe('multipleBirths.isAsked on the child selection screen', () => {
    const isAsked = isAskedOn('selectedChildScreen')

    it('watches the selected child', () => {
      expect(isAsked?.watchValue).toBe('selectedChild')
    })

    it('is set for a child the question is shown for', () => {
      expect(isAsked?.valueModifier?.('edd:2027-02-02', application)).toBe(YES)
    })

    it('is not set for a child that already has a leave', () => {
      expect(
        isAsked?.valueModifier?.(
          `vmst:${CHILD_WITH_LEAVE.vmstApplicationId}`,
          application,
        ),
      ).not.toBe(YES)
    })

    it('is not set for a child of the other parent', () => {
      expect(isAsked?.valueModifier?.('edd:2027-06-05', application)).not.toBe(
        YES,
      )
    })

    // "Ný umsókn" asks the question on the screen that follows.
    it('is not set for "Ný umsókn"', () => {
      expect(isAsked?.valueModifier?.(CHILD_NOT_IN_DATA, application)).not.toBe(
        YES,
      )
    })
  })

  describe('multipleBirths.isAsked on the new child birth screen', () => {
    const isAsked = isAskedOn('newChildBirthScreen')

    // That screen always shows the question: the applicant is the birth parent
    // of a child built from its own answers.
    it('is set whatever the selected child is', () => {
      expect(isAsked?.valueModifier?.(CHILD_NOT_IN_DATA, application)).toBe(YES)
    })
  })
})
