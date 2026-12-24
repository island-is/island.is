import {
  EmailModule,
  EmailService,
  emailModuleConfig,
} from '@island.is/email-service'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER, LoggingModule } from '@island.is/logging'
import { Test } from '@nestjs/testing'
import {
  ZendeskModule,
  ZendeskService,
  ZendeskServiceConfig,
} from '@island.is/clients/zendesk'
import { CommunicationsService } from './communications.service'
import { ContactUsInput } from './dto/contactUs.input'
import { TellUsAStoryInput } from './dto/tellUsAStory.input'
import {
  ServiceWebFormsInput,
  ServiceWebFormsInputWithInstitutionEmailAndConfig,
} from './dto/serviceWebForms.input'
import { CmsContentfulService, CmsModule, Form } from '@island.is/cms'
import { FileStorageConfig, FileStorageModule } from '@island.is/file-storage'
import { ConfigModule } from '@nestjs/config'
import { CommunicationsConfig } from './communications.config'
import { GenericFormInput } from './dto/genericForm.input'

describe('communicationsService', () => {
  const fakeServiceWebInput: ServiceWebFormsInput = {
    email: 'test@example.com',
    message: 'Test message',
    name: 'Tester',
    subject: 'Test',
    institutionSlug: 'stafraent-island',
    syslumadur: '',
    category: '',
    type: 'serviceWebForms',
  }
  const fakeContactUsInput: ContactUsInput = {
    email: 'test@example.com',
    message: 'Test message',
    name: 'Tester',
    phone: '1231234',
    subject: 'Test',
    type: 'contactUs',
  }
  const fakeTellUsAStoryInput: TellUsAStoryInput = {
    email: 'test@example.com',
    message: 'Test message',
    name: 'Tester',
    subject: 'Test',
    type: 'tellUsAStory',
    dateOfStory: '2020-11-21',
    organization: 'test',
    publicationAllowed: false,
  }
  let communicationsService: CommunicationsService
  let emailService: EmailService
  let zendeskService: ZendeskService
  let cmsContentfulService: CmsContentfulService
  let logger: Logger

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        LoggingModule,
        EmailModule,
        ZendeskModule,
        CmsModule,
        FileStorageModule,
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            FileStorageConfig,
            CommunicationsConfig,
            emailModuleConfig,
            ZendeskServiceConfig,
          ],
        }),
      ],
      providers: [CommunicationsService],
    }).compile()

    emailService = moduleRef.get<EmailService>(EmailService)
    zendeskService = moduleRef.get<ZendeskService>(ZendeskService)
    cmsContentfulService =
      moduleRef.get<CmsContentfulService>(CmsContentfulService)
    logger = moduleRef.get<Logger>(LOGGER_PROVIDER)
    communicationsService = moduleRef.get<CommunicationsService>(
      CommunicationsService,
    )
  })

  describe('getEmailTemplate', () => {
    it('should generate different templates', () => {
      // we know these two inputs should generate different templates
      const contactUsTemplate =
        communicationsService.getEmailTemplate(fakeContactUsInput)
      const tellUsAStoryTemplate = communicationsService.getEmailTemplate(
        fakeTellUsAStoryInput,
      )
      expect(contactUsTemplate).not.toMatchObject(tellUsAStoryTemplate)
    })
  })

  describe('getInputWithInstitutionEmail', () => {
    it('should get service web input with institution email', async () => {
      const inputWithInstitutionEmail: ServiceWebFormsInputWithInstitutionEmailAndConfig =
        {
          ...fakeServiceWebInput,
          institutionEmail: 'test@email.com',
          config: { emails: [] },
        }

      jest
        .spyOn(communicationsService, 'getInputWithInstitutionEmail')
        .mockImplementation(() => Promise.resolve(inputWithInstitutionEmail))

      const response = await communicationsService.getInputWithInstitutionEmail(
        fakeServiceWebInput,
      )

      expect(response).toEqual(inputWithInstitutionEmail)
    })
  })

  describe('submitTicket', () => {
    it('should try to submit a ticket', async () => {
      const testUser = {
        name: 'John Smith',
        email: 'john@smith.com',
        id: 1234,
      }

      jest
        .spyOn(zendeskService, 'submitTicket')
        .mockImplementation(() => Promise.resolve(true))

      jest
        .spyOn(zendeskService, 'getUserByEmail')
        .mockImplementation(() => Promise.resolve(testUser))

      jest
        .spyOn(zendeskService, 'createUser')
        .mockImplementation(() => Promise.resolve(testUser))

      expect(
        await communicationsService.sendZendeskTicket(fakeContactUsInput),
      ).toBe(true)
    })
  })

  describe('sendEmail', () => {
    it('should try to send emails', async () => {
      const result = 'successId'
      jest
        .spyOn(emailService, 'sendEmail')
        .mockImplementation(() => Promise.resolve(result))

      expect(await communicationsService.sendEmail(fakeContactUsInput)).toBe(
        true,
      )
    })

    it('should normalize thrown errors', async () => {
      jest.spyOn(emailService, 'sendEmail').mockImplementation(() => {
        throw new Error('Some unexpected error')
      })

      expect(async () => {
        await communicationsService.sendEmail(fakeContactUsInput)
      }).rejects.not.toThrow('Some unexpected error')
    })
  })

  describe('sendFormResponse', () => {
    const fakeGenericFormInput: GenericFormInput = {
      id: 'test-form-id',
      name: 'Tester',
      email: 'test@example.com',
      message: 'Test message',
      lang: 'is',
    }

    const courtField: NonNullable<Form['recipientFormFieldDecider']> = {
      id: 'court-field-id',
      title: 'Choose a court',
      placeholder: '',
      type: 'dropdown',
      required: true,
      options: ['Court A', ' Court B'],
      emailConfig: {
        'Court A': 'court.a@example.com',
        'Court B': 'court.b@example.com',
      },
    }

    const fakeForm = (overrides: Partial<Form> = {}): Form => ({
      id: 'test-form-id',
      title: 'Test form',
      intro: '',
      successText: '',
      fields: [courtField],
      recipientList: [],
      ...overrides,
    })

    const mockForm = (form: Form) =>
      jest
        .spyOn(cmsContentfulService, 'getForm')
        .mockImplementation(() => Promise.resolve(form))

    const mockSendEmail = () =>
      jest
        .spyOn(emailService, 'sendEmail')
        .mockImplementation(() => Promise.resolve('successId'))

    it('should send to the recipient list when no form field decides the recipient', async () => {
      mockForm(fakeForm({ recipientList: ['office@example.com'] }))
      const sendEmail = mockSendEmail()

      expect(
        await communicationsService.sendFormResponse(fakeGenericFormInput),
      ).toBe(true)
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: ['office@example.com'] }),
      )
    })

    it('should send to the email the deciding form field maps the chosen option to', async () => {
      mockForm(fakeForm({ recipientFormFieldDecider: courtField }))
      const sendEmail = mockSendEmail()

      expect(
        await communicationsService.sendFormResponse({
          ...fakeGenericFormInput,
          recipientFormFieldDeciderValue: 'Court A',
        }),
      ).toBe(true)
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'court.a@example.com' }),
      )
    })

    it('should ignore stray whitespace in the chosen option and in the email config keys', async () => {
      mockForm(
        fakeForm({
          recipientFormFieldDecider: {
            ...courtField,
            emailConfig: { ' Court A ': 'court.a@example.com' },
          },
        }),
      )
      const sendEmail = mockSendEmail()

      expect(
        await communicationsService.sendFormResponse({
          ...fakeGenericFormInput,
          recipientFormFieldDeciderValue: ' Court A',
        }),
      ).toBe(true)
      expect(sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'court.a@example.com' }),
      )
    })

    it('should not try to send and should log the form id when no recipient is configured', async () => {
      mockForm(fakeForm())
      const sendEmail = mockSendEmail()
      const logError = jest.spyOn(logger, 'error')

      expect(
        await communicationsService.sendFormResponse({
          ...fakeGenericFormInput,
          recipientFormFieldDeciderValue: 'Court A',
        }),
      ).toBe(false)
      expect(sendEmail).not.toHaveBeenCalled()
      expect(logError).toHaveBeenCalledWith(
        'Form has no recipient configured in the CMS',
        expect.objectContaining({ formId: 'test-form-id' }),
      )
    })
  })
})
