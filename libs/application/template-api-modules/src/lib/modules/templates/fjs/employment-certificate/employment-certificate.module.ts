import { Module } from '@nestjs/common'
import { ConfigModule } from '@island.is/nest/config'
import { EmploymentCertificateClientModule } from '@island.is/clients/fjs/employment-certificate'

import { EmploymentCertificateService } from './employment-certificate.service'
import { MilliMalaTicketSender } from './ticket/milli-mala-ticket-sender'
import { EmploymentCertificateTicketConfig } from './ticket/ticket.config'
import { EMPLOYMENT_CERTIFICATE_TICKET_SENDER } from './ticket/ticket.types'

@Module({
  imports: [
    EmploymentCertificateClientModule,
    ConfigModule.forRoot({ load: [EmploymentCertificateTicketConfig] }),
  ],
  providers: [
    EmploymentCertificateService,
    {
      provide: EMPLOYMENT_CERTIFICATE_TICKET_SENDER,
      useClass: MilliMalaTicketSender,
    },
  ],
  exports: [EmploymentCertificateService],
})
export class EmploymentCertificateModule {}
