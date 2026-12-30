import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  User,
} from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  Put,
  UseGuards,
  VERSION_NEUTRAL,
} from '@nestjs/common'
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import { RegistrationSlotsService } from './registrationSlots.service'
import { CreateRegistrationSlotDto } from './models/dto/createRegistrationSlot.dto'
import { RegistrationSlotDto } from './models/dto/registrationSlot.dto'
import { UpdateRegistrationSlotDto } from './models/dto/updateRegistrationSlot.dto'

@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(AdminPortalScope.formSystem)
@ApiTags('registration slots')
@Controller({ path: 'registrationSlots', version: ['1', VERSION_NEUTRAL] })
export class RegistrationSlotsController {
  constructor(
    private readonly registrationSlotsService: RegistrationSlotsService,
  ) {}

  @ApiOperation({ summary: 'Create a registration slot' })
  @ApiCreatedResponse({
    description: 'Create a registration slot',
    type: RegistrationSlotDto,
  })
  @ApiBody({ type: CreateRegistrationSlotDto })
  @Post()
  create(
    @CurrentUser() user: User,
    @Body() createRegistrationSlotDto: CreateRegistrationSlotDto,
  ): Promise<RegistrationSlotDto> {
    return this.registrationSlotsService.create(user, createRegistrationSlotDto)
  }

  @ApiOperation({ summary: 'Update registration slot' })
  @ApiNoContentResponse({
    description: 'Update registration slot',
  })
  @ApiBody({ type: UpdateRegistrationSlotDto })
  @ApiParam({ name: 'id', type: String })
  @Put(':id')
  async update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() updateRegistrationSlotDto: UpdateRegistrationSlotDto,
  ): Promise<void> {
    return this.registrationSlotsService.update(
      user,
      id,
      updateRegistrationSlotDto,
    )
  }

  @ApiOperation({ summary: 'Delete registration slot' })
  @ApiNoContentResponse({
    description: 'Delete registration slot',
  })
  @ApiParam({ name: 'id', type: String })
  @Delete(':id')
  async delete(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<void> {
    return this.registrationSlotsService.delete(user, id)
  }
}
