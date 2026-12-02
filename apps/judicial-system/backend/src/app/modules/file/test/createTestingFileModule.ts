import { mock } from 'jest-mock-extended'
import { Sequelize } from 'sequelize-typescript'

import { Test } from '@nestjs/testing'

import { LOGGER_PROVIDER } from '@island.is/logging'
import { ConfigModule, ConfigType } from '@island.is/nest/config'

import {
  SharedAuthModule,
  sharedAuthModuleConfig,
} from '@island.is/judicial-system/auth'
import { Message, MessageService } from '@island.is/judicial-system/message'

import { queueMessagesAfterCommit } from '../../../middleware'
import { AwsS3Service } from '../../aws-s3'
import { CaseService } from '../../case'
import { CourtService } from '../../court'
import {
  AppealCaseRepositoryService,
  CaseFileRepositoryService,
  CourtDocumentRepositoryService,
} from '../../repository'
import { fileModuleConfig } from '../file.config'
import { FileController } from '../file.controller'
import { FileService } from '../file.service'
import { InternalFileController } from '../internalFile.controller'
import { LimitedAccessFileController } from '../limitedAccessFile.controller'
import { PoliceDigitalCaseFileService } from '../policeDigitalCaseFiles/policeDigitalCaseFile.service'

jest.mock('@island.is/judicial-system/message')
jest.mock('../../../middleware/queueMessagesAfterCommit')
jest.mock('../../court/court.service.ts')
jest.mock('../../case/case.service.ts')

// Fresh jest.fn() map per module. Do not jest.mock AwsS3Service: that automock
// lives on a shared prototype across every file-module spec in a Jest worker,
// so mockResolvedValueOnce / mockReset from one suite leaks into another and
// yields { url: undefined } with no thrown error under the full CI suite.
const createMockAwsS3Service = () =>
  ({
    createPresignedPost: jest.fn(),
    objectExists: jest.fn(),
    putObject: jest.fn(),
    getSignedUrl: jest.fn(),
    getConfirmedIndictmentCaseSignedUrl: jest.fn(),
    getObject: jest.fn(),
    getConfirmedIndictmentCaseObject: jest.fn(),
    copyObject: jest.fn(),
    deleteObject: jest.fn(),
  } as unknown as jest.Mocked<AwsS3Service>)

export const createTestingFileModule = async () => {
  const awsS3Service = createMockAwsS3Service()

  const fileModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        load: [sharedAuthModuleConfig, fileModuleConfig],
      }),
    ],
    controllers: [
      FileController,
      InternalFileController,
      LimitedAccessFileController,
    ],
    providers: [
      SharedAuthModule,
      MessageService,
      CaseService,
      CourtService,
      { provide: AwsS3Service, useValue: awsS3Service },
      {
        provide: LOGGER_PROVIDER,
        useValue: {
          debug: jest.fn(),
          info: jest.fn(),
          warn: jest.fn(),
          error: jest.fn(),
        },
      },
      {
        provide: CaseFileRepositoryService,
        useValue: {
          findLiveByIdAndCase: jest.fn(),
          existsLiveByKey: jest.fn().mockResolvedValue(false),
          findByCaseAndPoliceFileId: jest.fn(),
          getNextOrderWithinChapterForUpdate: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
          updateById: jest.fn(),
          updateByIdAndCase: jest.fn(),
          updateByIdAndCaseWithoutDocument: jest.fn(),
          resetStoredInCourtFilesForCase: jest.fn(),
          clearHashesForCaseAndCategory: jest.fn(),
        },
      },
      {
        provide: AppealCaseRepositoryService,
        useValue: { update: jest.fn() },
      },
      FileService,
      { provide: Sequelize, useValue: { transaction: jest.fn() } },
    ],
  })
    .useMocker((token) => {
      if (typeof token === 'function') {
        return mock()
      }
    })
    .compile()

  const messageService = fileModule.get<MessageService>(MessageService)

  const courtService = fileModule.get<CourtService>(CourtService)

  const caseFileRepositoryService = fileModule.get<CaseFileRepositoryService>(
    CaseFileRepositoryService,
  )

  const appealCaseRepositoryService =
    fileModule.get<AppealCaseRepositoryService>(AppealCaseRepositoryService)

  const courtDocumentRepositoryService =
    fileModule.get<CourtDocumentRepositoryService>(
      CourtDocumentRepositoryService,
    )

  const fileConfig = fileModule.get<ConfigType<typeof fileModuleConfig>>(
    fileModuleConfig.KEY,
  )

  const fileService = fileModule.get<FileService>(FileService)

  // Guard against Nest useMocker handing FileService a different AwsS3 instance
  // than the useValue we configure in specs.
  if (
    (fileService as unknown as { awsS3Service: AwsS3Service }).awsS3Service !==
    awsS3Service
  ) {
    throw new Error(
      'createTestingFileModule: FileService was not injected with the useValue AwsS3Service',
    )
  }

  const policeDigitalCaseFileService =
    fileModule.get<PoliceDigitalCaseFileService>(PoliceDigitalCaseFileService)

  const fileController = fileModule.get<FileController>(FileController)

  const internalFileController = fileModule.get<InternalFileController>(
    InternalFileController,
  )

  const limitedAccessFileController =
    fileModule.get<LimitedAccessFileController>(LimitedAccessFileController)

  const sequelize = fileModule.get<Sequelize>(Sequelize)

  // Every message the module queues goes through the helper, so this is the
  // whole of what a request would send
  const queuedMessagesAfterCommit: Message[] = []
  const mockQueueMessagesAfterCommit = queueMessagesAfterCommit as jest.Mock
  mockQueueMessagesAfterCommit.mockImplementation((...msgs: Message[]) => {
    queuedMessagesAfterCommit.push(...msgs)
  })

  fileModule.close()

  return {
    queuedMessagesAfterCommit,
    sequelize,
    messageService,
    awsS3Service,
    courtService,
    caseFileRepositoryService,
    appealCaseRepositoryService,
    courtDocumentRepositoryService,
    fileConfig,
    fileService,
    policeDigitalCaseFileService,
    fileController,
    internalFileController,
    limitedAccessFileController,
  }
}
