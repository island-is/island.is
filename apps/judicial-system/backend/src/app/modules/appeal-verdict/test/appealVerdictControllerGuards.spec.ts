import { JwtAuthUserGuard, RolesGuard } from '@island.is/judicial-system/auth'
import { indictmentCases } from '@island.is/judicial-system/types'

import { publicProsecutorStaffRule } from '../../../guards'
import { verifyGuards, verifyRolesRules } from '../../../test'
import {
  CaseCompletedGuard,
  CaseExistsForUpdateGuard,
  CaseExistsGuard,
  CaseTypeGuard,
  CaseWriteGuard,
} from '../../case'
import { DefendantExistsGuard } from '../../defendant'
import { AppealVerdictController } from '../appealVerdict.controller'

const indictmentCaseType = [
  { guard: CaseTypeGuard, prop: { allowedCaseTypes: indictmentCases } },
]

describe('AppealVerdictController - Top-level guards', () => {
  verifyGuards(AppealVerdictController, undefined, [
    JwtAuthUserGuard,
    RolesGuard,
  ])
})

// Mutating send locks the case row. Declared order is pinned here.
describe('AppealVerdictController - sendToService guards', () => {
  verifyGuards(
    AppealVerdictController,
    'sendToService',
    [CaseExistsForUpdateGuard, CaseTypeGuard, CaseWriteGuard],
    indictmentCaseType,
  )
})

describe('AppealVerdictController - sendToService roles', () => {
  verifyRolesRules(AppealVerdictController, 'sendToService', [
    publicProsecutorStaffRule,
  ])
})

describe('AppealVerdictController - update guards', () => {
  verifyGuards(
    AppealVerdictController,
    'update',
    [CaseExistsForUpdateGuard, CaseTypeGuard, CaseWriteGuard],
    indictmentCaseType,
  )
})

describe('AppealVerdictController - update roles', () => {
  verifyRolesRules(AppealVerdictController, 'update', [
    publicProsecutorStaffRule,
  ])
})

// Sync opens its own transaction after LOKE polls: no case lock.
describe('AppealVerdictController - syncServiceStatuses guards', () => {
  verifyGuards(
    AppealVerdictController,
    'syncServiceStatuses',
    [CaseExistsGuard, CaseTypeGuard, CaseWriteGuard],
    indictmentCaseType,
  )
})

describe('AppealVerdictController - syncServiceStatuses roles', () => {
  verifyRolesRules(AppealVerdictController, 'syncServiceStatuses', [
    publicProsecutorStaffRule,
  ])
})

describe('AppealVerdictController - confirmServiceDecision guards', () => {
  verifyGuards(
    AppealVerdictController,
    'confirmServiceDecision',
    [CaseExistsForUpdateGuard, CaseTypeGuard, CaseWriteGuard],
    indictmentCaseType,
  )
})

describe('AppealVerdictController - confirmServiceDecision roles', () => {
  verifyRolesRules(AppealVerdictController, 'confirmServiceDecision', [
    publicProsecutorStaffRule,
  ])
})

describe('AppealVerdictController - clearServiceDecisionConfirmation guards', () => {
  verifyGuards(
    AppealVerdictController,
    'clearServiceDecisionConfirmation',
    [CaseExistsForUpdateGuard, CaseTypeGuard, CaseWriteGuard],
    indictmentCaseType,
  )
})

describe('AppealVerdictController - clearServiceDecisionConfirmation roles', () => {
  verifyRolesRules(
    AppealVerdictController,
    'clearServiceDecisionConfirmation',
    [publicProsecutorStaffRule],
  )
})

// Recording an acquittal locks the case row, as the send does.
describe('AppealVerdictController - updateAcquittal guards', () => {
  verifyGuards(
    AppealVerdictController,
    'updateAcquittal',
    [
      CaseExistsForUpdateGuard,
      CaseTypeGuard,
      CaseWriteGuard,
      DefendantExistsGuard,
      CaseCompletedGuard,
    ],
    indictmentCaseType,
  )
})

// Only the public prosecution office keeps this record: no prosecutor and no
// court role may write it.
describe('AppealVerdictController - updateAcquittal roles', () => {
  verifyRolesRules(AppealVerdictController, 'updateAcquittal', [
    publicProsecutorStaffRule,
  ])
})
