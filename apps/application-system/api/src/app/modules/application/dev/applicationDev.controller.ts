import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common'
import { ApiExcludeController } from '@nestjs/swagger'
import { IsNotEmpty, IsOptional, IsString } from 'class-validator'
import { ApplicationService } from '@island.is/application/api/core'
import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  ApplicationWithAttachments as BaseApplication,
  InstitutionNationalIds,
} from '@island.is/application/types'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import { User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Locale } from '@island.is/shared/types'
import { ApplicationActionService } from '../application-action.service'
import { isApplicationDevToolsEnabled } from './devTools'

type Actor = {
  nationalId: string
  label: string
  role: string | undefined
  events: string[]
}

export class SendEventBody {
  @IsString()
  @IsNotEmpty()
  event!: string

  /** Act as this national id. Optional when exactly one actor can send the event. */
  @IsOptional()
  @IsString()
  asNationalId?: string
}

/**
 * Local-only dev tools for driving applications through steps that other
 * parties (agencies, other parents, ...) normally perform.
 * Not in the OpenAPI schema and only registered when dev tools are enabled.
 */
@ApiExcludeController()
@Controller('dev/applications')
export class ApplicationDevController {
  constructor(
    private readonly applicationService: ApplicationService,
    private readonly applicationActionService: ApplicationActionService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  /** Who can act in the application's current state, and with which events. */
  @Get(':id/actors')
  async getActors(@Param('id', new ParseUUIDPipe()) id: string) {
    const { application, template } = await this.load(id)
    return {
      applicationId: id,
      type: application.typeId,
      state: application.state,
      actors: this.findActors(application, template),
    }
  }

  /**
   * Sends an event as another party. Skips auth, scope and delegation checks but
   * always enforces that the event is in the party's permitted events for the
   * current state (even if the applicationSystemDisableEventPermissionCheck
   * feature flag would disable that check on the real submit endpoint), then
   * runs the normal state change (onExit, transition, onEntry, persist).
   */
  @Post(':id/events')
  async sendEvent(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SendEventBody,
    @Query('locale') locale: Locale = 'is',
  ) {
    if (!body?.event) throw new BadRequestException('Body needs an "event"')

    const { application, template } = await this.load(id)
    const actors = this.findActors(application, template)

    let nationalId = body.asNationalId
    if (!nationalId) {
      const candidates = actors.filter((a) => a.events.includes(body.event))
      if (candidates.length !== 1) {
        throw new BadRequestException({
          message:
            candidates.length === 0
              ? `Nobody can send "${body.event}" in state ${application.state}`
              : `Several actors can send "${body.event}"; pass asNationalId`,
          state: application.state,
          actors,
        })
      }
      nationalId = candidates[0].nationalId
    }

    const user: User = {
      nationalId,
      scope: ['@island.is/applications:write'],
      authorization: '',
      client: 'application-dev-tools',
    }

    // Always enforce the subject's permitted events. The real submit endpoint
    // can skip this check via the applicationSystemDisableEventPermissionCheck
    // feature flag; the dev tool deliberately does not.
    const { role, events } = this.getRoleAndEvents(
      application,
      template,
      nationalId,
    )
    if (!role || !events.includes(body.event)) {
      throw new BadRequestException({
        message: `${nationalId} (role: ${role ?? 'none'}) cannot send "${
          body.event
        }" in state ${application.state}`,
        state: application.state,
        actors,
      })
    }

    const before = application.state
    this.logger.warn(
      `[application-dev-tools] sending ${body.event} on ${id} as ${nationalId}`,
    )
    const result = await this.applicationActionService.changeState(
      application,
      template,
      body.event,
      user,
      locale,
    )

    if (result.hasError) {
      throw new BadRequestException({
        message: 'State change failed',
        error: result.error,
      })
    }

    return {
      applicationId: id,
      event: body.event,
      actedAs: nationalId,
      hasChanged: result.hasChanged,
      before,
      after: result.application.state,
    }
  }

  private async load(id: string) {
    // Defense in depth: the controller is only registered when enabled
    if (!isApplicationDevToolsEnabled()) throw new NotFoundException()
    const model = await this.applicationService.findOneById(id)
    if (!model) throw new NotFoundException(`No application with id ${id}`)
    if (model.pruned) {
      throw new BadRequestException('Application is pruned and read-only')
    }
    const application = model.toJSON() as BaseApplication
    const template = await getApplicationTemplateByTypeId(application.typeId)
    if (!template) {
      throw new BadRequestException(
        `No template for type ${application.typeId}`,
      )
    }
    return { application, template }
  }

  private findActors(
    application: BaseApplication,
    template: Awaited<ReturnType<typeof getApplicationTemplateByTypeId>>,
  ): Actor[] {
    const candidates = new Map<string, string>()
    candidates.set(application.applicant, 'applicant')
    application.assignees?.forEach((a) => candidates.set(a, 'assignee'))
    Object.entries(InstitutionNationalIds).forEach(([name, kt]) => {
      if (!candidates.has(kt)) candidates.set(kt, `institution ${name}`)
    })

    return [...candidates.entries()]
      .map(([nationalId, label]) => ({
        nationalId,
        label,
        ...this.getRoleAndEvents(application, template, nationalId),
      }))
      .filter((a) => a.role && a.events.length > 0)
  }

  private getRoleAndEvents(
    application: BaseApplication,
    template: Awaited<ReturnType<typeof getApplicationTemplateByTypeId>>,
    nationalId: string,
  ): { role: string | undefined; events: string[] } {
    const role = template.mapUserToRole(nationalId, application) as
      | string
      | undefined
    const events = role
      ? new ApplicationTemplateHelper(
          application,
          template,
        ).getPermittedEventsForRole(role)
      : []
    return { role, events }
  }
}
