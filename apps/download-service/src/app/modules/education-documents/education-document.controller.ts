import { Response } from 'express'
import {
  BadRequestException,
  Controller,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common'
import { ConfigType } from '@nestjs/config'
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiGatewayTimeoutResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger'

import { ApiScope } from '@island.is/auth/scopes'
import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import { PrimarySchoolClientService } from '@island.is/clients/mms/primary-school'
import {
  UniversityCareersClientService,
  UniversityIdShort,
  UniversityShortIdMap,
} from '@island.is/clients/university-careers'
import {
  type Logger,
  LOGGER_PROVIDER,
  withLoggingContext,
} from '@island.is/logging'
import { AuditService } from '@island.is/nest/audit'
import { HttpProblemResponse } from '@island.is/nest/problem'
import { unmaskString } from '@island.is/shared/utils'

import { withTimeout } from '../../utils/withTimeout'
import { PrimarySchoolAssignmentResultParamsDto } from './dto/primarySchoolAssignmentResultParams.dto'
import { EducationDocumentsConfig } from './education-document.config'

export const validateUniversityFileUrl = (url: string): string => {
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > 2048) {
    throw new BadRequestException('Invalid document path')
  }

  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) {
    throw new BadRequestException('Invalid document path')
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
    throw new BadRequestException('Document path must be relative')
  }

  const pathEnd = trimmed.search(/[?#]/)
  const rawPath = pathEnd === -1 ? trimmed : trimmed.slice(0, pathEnd)
  if (!rawPath || rawPath.startsWith('//')) {
    throw new BadRequestException('Invalid document path')
  }

  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(rawPath)
  } catch {
    throw new BadRequestException('Invalid document path encoding')
  }

  if (/[\u0000-\u001F\u007F\\]/.test(decodedPath) || decodedPath.startsWith('//')) {
    throw new BadRequestException('Invalid document path')
  }

  if (decodedPath.split('/').some((segment) => segment === '.' || segment === '..')) {
    throw new BadRequestException('Document path must not contain traversal')
  }

  return trimmed
}

const toSafeFilenamePart = (url: string): string => {
  const rawPath = url.split(/[?#]/)[0]
  const baseName = rawPath.split('/').filter(Boolean).pop() ?? 'document'
  const safe = baseName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80)
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`
}

@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(ApiScope.education)
@Controller('education')
export class EducationController {
  constructor(
    private readonly universitiesApi: UniversityCareersClientService,
    private readonly primarySchoolService: PrimarySchoolClientService,
    private readonly auditService: AuditService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    @Inject(EducationDocumentsConfig.KEY)
    private readonly educationDocumentsConfig: ConfigType<
      typeof EducationDocumentsConfig
    >,
  ) {}

  @Post('/graduation/:university/:file')
  @Header('Content-Type', 'application/pdf')
  @ApiOkResponse({
    content: { 'application/pdf': {} },
    description:
      'Get a education graduation document from the university of Iceland service',
  })
  async getEducationGraduationPDF(
    @Param('university') uni: UniversityIdShort,
    @Param('file') file: string,
    @CurrentUser()
    user: User,
    @Res() res: Response,
  ) {
    const unmaskedUrl = await unmaskString(file, user.nationalId)

    if (!unmaskedUrl) {
      return res.status(404).json({
        statusCode: 404,
        message: 'Document not found',
      })
    }

    const url = validateUniversityFileUrl(unmaskedUrl)
    const university = UniversityShortIdMap[uni]
    const documentResponse = await this.universitiesApi.downloadFile(
      user,
      url,
      university,
    )

    if (documentResponse) {
      this.auditService.audit({
        action: 'getStudentTrackEducationGraduationPdf',
        auth: user,
        resources: `${university}/${url}`,
      })

      const contentArrayBuffer = await documentResponse.arrayBuffer()
      const buffer = Buffer.from(contentArrayBuffer)

      res.header('Content-length', buffer.length.toString())
      res.header(
        'Content-Disposition',
        `attachment; filename="${user.nationalId}-skoli-${university}-${toSafeFilenamePart(url)}"`,
      )
      res.header('Content-Type', 'application/pdf')
      res.header('Pragma', 'no-cache')
      res.header(
        'Cache-Control',
        'no-cache, no-store, max-age=0, must-revalidate',
      )
      return res.status(200).end(buffer)
    }
    return res.end()
  }

  @Post('/primary-school/:studentId/result/:assignmentResultId/pdf')
  @Header('Content-Type', 'application/pdf')
  @ApiOkResponse({
    content: { 'application/pdf': {} },
    description: 'Get a primary school assignment result PDF',
  })
  async getPrimarySchoolAssignmentResultPdf(
    @Param('studentId') studentId: string,
    @Param('assignmentResultId') assignmentResultId: string,
    @CurrentUser() user: User,
    @Res() res: Response,
  ) {
    try {
      const blob = await this.primarySchoolService.getAssignmentResultPdf(
        user,
        studentId,
        assignmentResultId,
      )

      if (blob) {
        this.auditService.audit({
          action: 'getPrimarySchoolAssignmentResultPdf',
          auth: user,
          resources: `${studentId}/${assignmentResultId}`,
        })

        const contentArrayBuffer = await blob.arrayBuffer()
        const buffer = Buffer.from(contentArrayBuffer)

        res.header('Content-length', buffer.length.toString())
        res.header(
          'Content-Disposition',
          `attachment; filename="${user.nationalId}-namsmat-${assignmentResultId}.pdf"`,
        )
        res.header('Content-Type', 'application/pdf')
        res.header('Pragma', 'no-cache')
        res.header(
          'Cache-Control',
          'no-cache, no-store, max-age=0, must-revalidate',
        )
        return res.status(200).end(buffer)
      }
      return res.status(404).end()
    } catch (error) {
      this.logger.error('Failed to get primary school assignment result PDF', {
        errorMessage: error.message,
        errorStack: error.stack,
        assignmentResultId,
      })
      return res.status(500).end()
    }
  }

  @Post('/primary-school/:studentId/result/:assignmentResultId/pdf-v2')
  @HttpCode(200)
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOkResponse({
    content: { 'application/pdf': {} },
    description: 'Get a primary school assignment result PDF',
  })
  @ApiBadRequestResponse({ type: HttpProblemResponse })
  @ApiUnauthorizedResponse({ type: HttpProblemResponse })
  @ApiForbiddenResponse({ type: HttpProblemResponse })
  @ApiNotFoundResponse({ type: HttpProblemResponse })
  @ApiInternalServerErrorResponse({ type: HttpProblemResponse })
  @ApiGatewayTimeoutResponse({ type: HttpProblemResponse })
  async getPrimarySchoolAssignmentResultPdfV2(
    @Param() params: PrimarySchoolAssignmentResultParamsDto,
    @CurrentUser() user: User,
  ) {
    const { studentId, assignmentResultId } = params

    this.logger.debug('Serving primary school assignment result PDF request', {
      studentId,
      assignmentResultId,
    })

    return withLoggingContext({ studentId, assignmentResultId }, async () => {
      const blob = await withTimeout(
        this.educationDocumentsConfig.primarySchoolPdfTimeoutMs,
        (signal) =>
          this.primarySchoolService.getAssignmentResultPdf(
            user,
            studentId,
            assignmentResultId,
            signal,
          ),
      )

      if (!blob) {
        throw new NotFoundException(
          'Primary school assignment result PDF not found',
        )
      }

      this.auditService.audit({
        action: 'getPrimarySchoolAssignmentResultPdf',
        auth: user,
        resources: `${studentId}/${assignmentResultId}`,
      })

      const buffer = Buffer.from(await blob.arrayBuffer())
      return new StreamableFile(buffer, {
        type: 'application/pdf',
        disposition: `attachment; filename="namsmat-${assignmentResultId}.pdf"`,
        length: buffer.length,
      })
    })
  }
}
