import { ObjectType } from '@nestjs/graphql'
import { PaginatedResponse } from '@island.is/nest/pagination'
import { UosLicense } from './uosLicense.model'

@ObjectType('UosLicenses')
export class UosLicenses extends PaginatedResponse(UosLicense) {}
