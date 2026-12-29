import type { User } from '@island.is/auth-nest-tools'
import { CurrentUser, IdsUserGuard } from '@island.is/auth-nest-tools'
import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  UseGuards,
  VERSION_NEUTRAL,
} from '@nestjs/common'
import {
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import { RegistrationParticipantDto } from './models/dto/registrationParticipant.dto'
import { RegistrationStatusDto } from './models/dto/registrationStatus.dto'
import { SetRegistrationParticipantsDto } from './models/dto/setRegistrationParticipants.dto'
import { UpdateRegistrationParticipantDto } from './models/dto/updateRegistrationParticipant.dto'
import { RegistrationParticipantsService } from './registrationParticipants.service'

@UseGuards(IdsUserGuard)
@ApiTags('registration participants')
@Controller({
  path: 'registrationParticipants',
  version: ['1', VERSION_NEUTRAL],
})
export class RegistrationParticipantsController {
  constructor(
    private readonly registrationParticipantsService: RegistrationParticipantsService,
  ) {}

  @ApiOperation({
    summary:
      'Get available seats and the participants of an application for a registration field',
  })
  @ApiOkResponse({ type: RegistrationStatusDto })
  @ApiParam({ name: 'applicationId', type: String })
  @ApiParam({ name: 'fieldId', type: String })
  @Get('application/:applicationId/field/:fieldId')
  getStatus(
    @CurrentUser() user: User,
    @Param('applicationId') applicationId: string,
    @Param('fieldId') fieldId: string,
  ): Promise<RegistrationStatusDto> {
    return this.registrationParticipantsService.getStatus(
      user,
      applicationId,
      fieldId,
    )
  }

  @ApiOperation({
    summary:
      'Choose a registration slot and the number of participants for an application',
  })
  @ApiOkResponse({ type: RegistrationStatusDto })
  @ApiParam({ name: 'applicationId', type: String })
  @ApiParam({ name: 'fieldId', type: String })
  @ApiBody({ type: SetRegistrationParticipantsDto })
  @Put('application/:applicationId/field/:fieldId')
  setParticipants(
    @CurrentUser() user: User,
    @Param('applicationId') applicationId: string,
    @Param('fieldId') fieldId: string,
    @Body() setRegistrationParticipantsDto: SetRegistrationParticipantsDto,
  ): Promise<RegistrationStatusDto> {
    return this.registrationParticipantsService.setParticipants(
      user,
      applicationId,
      fieldId,
      setRegistrationParticipantsDto,
    )
  }

  @ApiOperation({ summary: 'Update the details of a registration participant' })
  @ApiOkResponse({ type: RegistrationParticipantDto })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateRegistrationParticipantDto })
  @Put('participant/:id')
  updateParticipant(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() updateRegistrationParticipantDto: UpdateRegistrationParticipantDto,
  ): Promise<RegistrationParticipantDto> {
    return this.registrationParticipantsService.updateParticipant(
      user,
      id,
      updateRegistrationParticipantDto,
    )
  }
}
