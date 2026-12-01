import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  HasMany,
  Model,
  Table,
  UpdatedAt,
} from 'sequelize-typescript'

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

import {
  AppealVerdictReviewDecision,
  DefendantPlea,
  DefenderChoice,
  Gender,
  IndictmentCaseReviewDecision,
  PunishmentType,
  RequestSharedWithDefender,
  SubpoenaType,
} from '@island.is/judicial-system/types'

import { AppealVerdict } from './appealVerdict.model'
import { Case } from './case.model'
import { CaseDefendantPoliceCaseNumber } from './caseDefendantPoliceCaseNumber.model'
import { DefendantEventLog } from './defendantEventLog.model'
import { Subpoena } from './subpoena.model'
import { Verdict } from './verdict.model'

@Table({
  tableName: 'defendant',
  timestamps: true,
})
export class Defendant extends Model {
  static isConfirmedDefenderOfDefendant(
    defenderNationalId: string,
    defendants?: Defendant[],
  ) {
    return defendants?.some(
      (defendant) =>
        defendant.isDefenderChoiceConfirmed &&
        defendant.defenderNationalId === defenderNationalId,
    )
  }

  static isConfirmedDefenderOfDefendantWithCaseFileAccess(
    defenderNationalId: string,
    defendants?: Defendant[],
  ) {
    return defendants?.some(
      (defendant) =>
        defendant.isDefenderChoiceConfirmed &&
        defendant.caseFilesSharedWithDefender &&
        defendant.defenderNationalId === defenderNationalId,
    )
  }

  static isConfirmedDefenderOfSpecificDefendantWithCaseFileAccess(
    defenderNationalId: string,
    defendantId: string,
    defendants?: Defendant[],
  ) {
    const defendant = defendants?.find((d) => d.id === defendantId)
    if (!defendant) {
      return false
    }
    return (
      defendant.isDefenderChoiceConfirmed &&
      defendant.caseFilesSharedWithDefender &&
      defendant.defenderNationalId === defenderNationalId
    )
  }

  // Court of appeals confirmation: the advocate recorded on the verdict appeal,
  // distinct from the district-court defender on the same defendant row.
  // Waived appointments stay confirmed in the row but no longer act on the appeal.
  static isConfirmedAppealDefenderOfDefendant(
    appealDefenderNationalId: string,
    defendants?: Defendant[],
  ) {
    return defendants?.some(
      (defendant) =>
        defendant.isAppealDefenderConfirmed &&
        !defendant.isAppealDefenderWaived &&
        defendant.appealDefenderNationalId === appealDefenderNationalId,
    )
  }

  @Column({
    type: DataType.UUID,
    primaryKey: true,
    allowNull: false,
    defaultValue: DataType.UUIDV4,
  })
  @ApiProperty({ type: String })
  id!: string

  @CreatedAt
  @ApiProperty({ type: Date })
  created!: Date

  @UpdatedAt
  @ApiProperty({ type: Date })
  modified!: Date

  @ForeignKey(() => Case)
  @Column({ type: DataType.UUID, allowNull: false })
  @ApiProperty({ type: String })
  caseId!: string

  @BelongsTo(() => Case, 'caseId')
  @ApiPropertyOptional({ type: () => Case })
  case?: Case

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  noNationalId?: boolean

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  nationalId?: string

  // ATTENTION: This will contain the DOB from **LOKE** but we can migrate later internal DOB currently stored as nationalId in the same schema
  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  dateOfBirth?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  name?: string

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(Gender),
  })
  @ApiPropertyOptional({ enum: Gender })
  gender?: Gender

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  address?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  citizenship?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  defenderName?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  defenderNationalId?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  defenderEmail?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  defenderPhoneNumber?: string

  /**********
   * When the prosecutor's request should become accessible to this
   * defendant's defender - optional. Sharing timing for request cases
   * lives on the defendant only.
   **********/
  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(RequestSharedWithDefender),
  })
  @ApiPropertyOptional({ enum: RequestSharedWithDefender })
  requestSharedWithDefender?: RequestSharedWithDefender

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(DefenderChoice),
  })
  @ApiPropertyOptional({ enum: DefenderChoice })
  defenderChoice?: DefenderChoice

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(DefendantPlea),
  })
  @ApiProperty({ enum: DefendantPlea })
  defendantPlea?: DefendantPlea

  // This is the currently selected subpoena type per defendant but we also
  // store the subpoena type in the subpoenas table to keep the history.
  // We will later remove it from the defendant table when we fix the
  // handling of new subpoenas per defendant.
  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(SubpoenaType),
  })
  @ApiPropertyOptional({ enum: SubpoenaType })
  subpoenaType?: SubpoenaType

  @HasMany(() => Subpoena, { foreignKey: 'defendantId' })
  @ApiPropertyOptional({ type: () => Subpoena, isArray: true })
  subpoenas?: Subpoena[]

  @HasMany(() => CaseDefendantPoliceCaseNumber, { foreignKey: 'defendantId' })
  @ApiPropertyOptional({
    type: () => CaseDefendantPoliceCaseNumber,
    isArray: true,
  })
  caseDefendantPoliceCaseNumbers?: CaseDefendantPoliceCaseNumber[]

  @Column({ type: DataType.VIRTUAL })
  @ApiProperty({ type: String, isArray: true })
  get policeCaseNumbers(): string[] {
    const rows = this.caseDefendantPoliceCaseNumbers

    return [...new Set((rows ?? []).map((r) => r.policeCaseNumber))].sort(
      (a, b) => a.localeCompare(b),
    )
  }

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(DefenderChoice),
  })
  @ApiPropertyOptional({ enum: DefenderChoice })
  requestedDefenderChoice?: DefenderChoice

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  requestedDefenderNationalId?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  requestedDefenderName?: string

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isDefenderChoiceConfirmed?: boolean

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  caseFilesSharedWithDefender?: boolean

  // Citizen wish for CoA counsel (digital mailbox), separate from the
  // court-settled appealDefender* columns below.
  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(DefenderChoice),
  })
  @ApiPropertyOptional({ enum: DefenderChoice })
  requestedAppealDefenderChoice?: DefenderChoice

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  requestedAppealDefenderNationalId?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  requestedAppealDefenderName?: string

  // The defender who appealed the verdict, when that is not the defender of
  // record - typically a defender with rights before the court of appeals,
  // reaching the public prosecution office by letter. Information only: no
  // access follows from these until the court of appeals confirms the defender.
  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  appealDefenderName?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  appealDefenderNationalId?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  appealDefenderEmail?: string

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  appealDefenderPhoneNumber?: string

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isAppealDefenderConfirmed?: boolean

  // Whether the defendant wants no counsel for the appeal. Null while the
  // court of appeals has not recorded a stance, so that an unanswered case and
  // one that declined counsel do not look alike.
  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isAppealDefenderWaived?: boolean

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isSentToPrisonAdmin?: boolean

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isRegisteredInPrisonSystem?: boolean

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(PunishmentType),
  })
  @ApiPropertyOptional({ enum: PunishmentType })
  punishmentType?: PunishmentType

  @HasMany(() => DefendantEventLog, { foreignKey: 'defendantId' })
  @ApiPropertyOptional({ type: () => DefendantEventLog, isArray: true })
  eventLogs?: DefendantEventLog[]

  // Note: specific for subpoena service, if it was delivered via specific process like the legal paper
  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isAlternativeService?: boolean

  @Column({ type: DataType.STRING, allowNull: true })
  @ApiPropertyOptional({ type: String })
  alternativeServiceDescription?: string

  @HasMany(() => Verdict, { foreignKey: 'defendantId' })
  @ApiPropertyOptional({ type: () => Verdict, isArray: true })
  verdicts?: Verdict[]

  @HasMany(() => AppealVerdict, { foreignKey: 'defendantId' })
  @ApiPropertyOptional({ type: () => AppealVerdict, isArray: true })
  appealVerdicts?: AppealVerdict[]

  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(IndictmentCaseReviewDecision),
  })
  @ApiPropertyOptional({ enum: IndictmentCaseReviewDecision })
  indictmentReviewDecision?: IndictmentCaseReviewDecision

  // The public prosecution's decision on the court of appeals verdict, taken
  // by the prosecutor who argued the appeal once the court has released its
  // outcome. One per defendant, whoever appealed.
  @Column({
    type: DataType.ENUM,
    allowNull: true,
    values: Object.values(AppealVerdictReviewDecision),
  })
  @ApiPropertyOptional({ enum: AppealVerdictReviewDecision })
  appealVerdictReviewDecision?: AppealVerdictReviewDecision

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isDrivingLicenseSuspended?: boolean

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  publicProsecutorIsRegisteredInPoliceSystem?: boolean

  @Column({ type: DataType.BOOLEAN, allowNull: true })
  @ApiPropertyOptional({ type: Boolean })
  isClosedWithoutEnforcement?: boolean

  // Not persisted — computed on fetch and attached by the case controller
  connectedCases?: Case[]
}
