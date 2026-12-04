import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import type { Locale } from '@island.is/shared/types'
import { BadRequestException, UseGuards } from '@nestjs/common'
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql'

import { SdfService } from './sdf.service'
import {
  SdfNoticeCode,
  SdfScreen,
  SdfValidateResult,
  SdfValidateResponseShape,
  SdfGetScreenInput,
  SdfExecuteActionInput,
} from './sdf.model'
import type { ScreenDto } from '../../gen/fetch'

// The answers arrive as a JSON string, and only an object is a set of answers.
const parseAnswers = (
  answers: string | null | undefined,
): Record<string, unknown> | undefined => {
  if (!answers) {
    return undefined
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(answers)
  } catch {
    throw new BadRequestException('answers must be valid JSON')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new BadRequestException('answers must be a JSON object')
  }
  return parsed as Record<string, unknown>
}

const mapRestScreenToGql = (dto: ScreenDto): SdfScreen => {
  return {
    applicationId: dto.applicationId,
    locale: dto.locale,
    header: {
      title: dto.header.title,
      description: dto.header.description,
      applicationName: dto.header.applicationName,
      institutionName: dto.header.institutionName,
      logo: dto.header.logo,
    },
    stepper: {
      sections: dto.stepper.sections.map((s) => ({
        id: s.id,
        title: s.title,
        isComplete: s.isComplete,
        children: s.children.map((c) => ({
          id: c.id,
          title: c.title,
        })),
      })),
      activeSectionIndex: dto.stepper.activeSectionIndex,
      activeSubSectionIndex: dto.stepper.activeSubSectionIndex,
    },
    page: {
      id: dto.page.id,
      index: dto.page.index,
      sectionIndex: dto.page.sectionIndex,
      subSectionIndex: dto.page.subSectionIndex,
      components: dto.page.components as SdfScreen['page']['components'],
      errors: dto.page.errors.map((e) => ({
        componentId: e.componentId,
        message: e.message,
      })),
    },
    footer: {
      buttons: dto.footer.buttons.map((b) => ({
        id: b.id,
        text: b.text,
        variant: b.variant,
        actionType: b.actionType,
      })),
      canGoBack: dto.footer.canGoBack,
    },
    answers:
      dto.answers === undefined || dto.answers === null
        ? undefined
        : (dto.answers as Record<string, unknown>),
    notice: dto.notice
      ? {
          code: dto.notice.code as unknown as SdfNoticeCode,
          message: dto.notice.message,
        }
      : undefined,
  }
}

@UseGuards(IdsUserGuard, ScopesGuard)
@Resolver()
export class SdfResolver {
  constructor(private readonly sdfService: SdfService) {}

  @Query(() => SdfScreen, { name: 'applicationSdfScreen' })
  async getScreen(
    @Args('input') input: SdfGetScreenInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<SdfScreen> {
    const dto = await this.sdfService.getScreen(
      input.applicationId,
      input.screen ?? undefined,
      locale,
      user,
    )
    return mapRestScreenToGql(dto)
  }

  @Mutation(() => SdfScreen, { name: 'applicationSdfAction' })
  async executeAction(
    @Args('input') input: SdfExecuteActionInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<SdfScreen> {
    const answers = parseAnswers(input.answers)

    const dto = await this.sdfService.executeAction(
      input.applicationId,
      input.actionType,
      answers,
      input.screen,
      locale,
      user,
      input.fieldIds,
      input.event,
      input.refetchTemplateApiActions,
    )
    return mapRestScreenToGql(dto)
  }

  /**
   * Lightweight mutation that validates a subset of fields and/or recomputes
   * display-field values for the current page without producing a fresh screen
   * snapshot. Intended for reactive updates (debounced keystrokes) where a
   * full screen re-render is wasteful. See SdfScreenService.validateFields.
   */
  @Mutation(() => SdfValidateResult, { name: 'applicationSdfValidate' })
  async validate(
    @Args('input') input: SdfExecuteActionInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<SdfValidateResult> {
    const answers = parseAnswers(input.answers)

    const result = await this.sdfService.validate(
      input.applicationId,
      answers,
      input.fieldIds ?? undefined,
      locale,
      user,
      input.screen,
    )

    return {
      errors: (result.errors ?? []).map(
        (e: NonNullable<SdfValidateResponseShape['errors']>[number]) => ({
          componentId: e.componentId,
          message: e.message,
        }),
      ),
      displayValues: result.displayValues ?? undefined,
    }
  }
}
