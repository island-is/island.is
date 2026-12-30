import { ApiProperty } from '@nestjs/swagger'

import { PageInfoDto } from '@island.is/nest/pagination'

import { AppLoginDto } from './app-login.dto'

export class AppLoginsPaginatedDto {
  @ApiProperty()
  pageInfo!: PageInfoDto

  @ApiProperty()
  totalCount!: number

  @ApiProperty({ type: [AppLoginDto] })
  data!: AppLoginDto[]
}
