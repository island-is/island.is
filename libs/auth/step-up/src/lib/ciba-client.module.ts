import { DynamicModule, Module, ModuleMetadata } from '@nestjs/common'

import {
  CIBA_CLIENT_OPTIONS,
  CibaClient,
  CibaClientOptions,
} from './ciba.client'

export interface CibaClientModuleOptions {
  imports?: ModuleMetadata['imports']
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inject?: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useFactory: (...args: any[]) => CibaClientOptions
}

@Module({})
export class CibaClientModule {
  static register({
    imports,
    inject,
    useFactory,
  }: CibaClientModuleOptions): DynamicModule {
    return {
      module: CibaClientModule,
      imports,
      providers: [
        { provide: CIBA_CLIENT_OPTIONS, useFactory, inject },
        CibaClient,
      ],
      exports: [CibaClient],
    }
  }
}
