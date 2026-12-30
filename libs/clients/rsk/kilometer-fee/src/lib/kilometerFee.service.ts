import { Injectable } from '@nestjs/common'

import { User, withAuthContext } from '@island.is/auth-nest-tools'
import { dataOr404Null } from '@island.is/clients/middlewares'

import {
  getKilometerFee,
  getKilometerFeeExport,
  KilometerFee,
} from '../../gen/fetch'
import { mockKilometerFee } from './kilometerFee.mock'

@Injectable()
export class RskKilometerFeeClientService {
  getFee = async (
    user: User,
    permno: string,
    year: number,
  ): Promise<KilometerFee | null> => {
    if (
      process.env.NODE_ENV === 'development' &&
      process.env.MOCK_RSK_KILOMETER_FEE === 'true'
    ) {
      return mockKilometerFee(permno, year)
    }

    return withAuthContext(user, () =>
      dataOr404Null(getKilometerFee({ path: { permno }, query: { year } })),
    )
  }

  getFeeExport = (
    user: User,
    permno: string,
    year: number,
  ): Promise<Blob | null> =>
    withAuthContext(user, () =>
      dataOr404Null(
        getKilometerFeeExport({
          path: { permno },
          query: { year },
          headers: {
            Accept:
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          },
        }),
      ),
    )
}
