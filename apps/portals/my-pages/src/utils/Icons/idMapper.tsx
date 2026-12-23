import type { IconMapIcon } from '@island.is/island-ui/core'

import Receipt, { RECEIPT_ICON_ID } from '../../components/AnimatedIcon/Receipt'
import Home, { HOME_ICON_ID } from '../../components/AnimatedIcon/Home'
import Car, { CAR_ICON_ID } from '../../components/AnimatedIcon/Car'
import FileTrayFull, {
  FILE_TRAY_FULL_ICON_ID,
} from '../../components/AnimatedIcon/FileTrayFull'
import Reader from '../../components/AnimatedIcon/Reader'
import Mail, { MAIL_ICON_ID } from '../../components/AnimatedIcon/Mail'
import School, { SCHOOL_ICON_ID } from '../../components/AnimatedIcon/School'
import LockClosed, {
  LOCK_CLOSED_ICON_ID,
} from '../../components/AnimatedIcon/LockClosed'
import Wallet, { WALLET_ICON_ID } from '../../components/AnimatedIcon/Wallet'
import Cellular, {
  CELLULAR_ICON_ID,
} from '../../components/AnimatedIcon/Cellular'
import Person, { PERSON_ICON_ID } from '../../components/AnimatedIcon/Person'
import Business, {
  BUSINESS_ICON_ID,
} from '../../components/AnimatedIcon/Business'
import LogOut, { LOG_OUT_ICON_ID } from '../../components/AnimatedIcon/LogOut'
import People, { PEOPLE_ICON_ID } from '../../components/AnimatedIcon/People'
import Airplane, {
  AIRPLANE_ICON_ID,
} from '../../components/AnimatedIcon/Airplane'
import Heart, { HEART_ICON_ID } from '../../components/AnimatedIcon/Heart'
import CardWithCheckmark, {
  CARD_WITH_CHECKMARK_ICON_ID,
} from '../../components/AnimatedIcon/CardWithCheckmark'
import Gavel, { GAVEL_ICON_ID } from '../../components/AnimatedIcon/Gavel'
import Election, {
  ELECTION_ICON_ID,
} from '../../components/AnimatedIcon/Election'
import Scale, { SCALE_ICON_ID } from '../../components/AnimatedIcon/Scale'
import Sprig, { SPRIG_ICON_ID } from '../../components/AnimatedIcon/Sprig'

const defineIconTypes = <T extends Record<string, IconMapIcon>>(types: T) =>
  types

const ICON_TYPE = defineIconTypes({
  // Starfsleyfi
  RECEIPT: 'receipt',
  // Ökutæki
  CAR: 'car',
  // Umsóknir
  FILE_TRAY_FULL: 'fileTrayFull',
  // Pósthólf
  READER: 'reader',
  // Nýtt pósthólf
  MAIL: 'mail',
  // Fjármál
  CELLULAR: 'cellular',
  // Fasteignir
  HOME_WITH_CAR: 'homeWithCar',
  // Aðgangsstýringar
  LOCK_CLOSED: 'lockClosed',
  // Aðgangsstýringar vol.2
  PEOPLE: 'people',
  // Menntun
  SCHOOL: 'school',
  // Útskrá
  LOG_OUT: 'logOut',
  // Notandi
  PERSON: 'person',
  // Skírteini
  WALLET: 'wallet',
  // Fyrirtæki
  BUSINESS: 'business',
  // Loftbrú
  AIRPLANE: 'airplane',
  // Heilsa
  HEART: 'heart',
  // Framfærslur
  CARD_WITH_CHECKMARK: 'cardWithCheckmark',
  // Lög og reglur
  GAVEL: 'gavel',
  // Kosningar
  ELECTION: 'election',
  // Jafnrétti í vinnu
  SCALE: 'scale',
  // Dánarbú
  SPRIG: 'sprig',
} as const)

export const iconIdMapper = (iconType: string) => {
  switch (iconType) {
    case ICON_TYPE.RECEIPT:
      return RECEIPT_ICON_ID
    case ICON_TYPE.CAR:
      return CAR_ICON_ID
    case ICON_TYPE.FILE_TRAY_FULL:
      return FILE_TRAY_FULL_ICON_ID
    case ICON_TYPE.MAIL:
      return MAIL_ICON_ID
    case ICON_TYPE.CELLULAR:
      return CELLULAR_ICON_ID
    case ICON_TYPE.HOME_WITH_CAR:
      return HOME_ICON_ID
    case ICON_TYPE.LOCK_CLOSED:
      return LOCK_CLOSED_ICON_ID
    case ICON_TYPE.PEOPLE:
      return PEOPLE_ICON_ID
    case ICON_TYPE.SCHOOL:
      return SCHOOL_ICON_ID
    case ICON_TYPE.LOG_OUT:
      return LOG_OUT_ICON_ID
    case ICON_TYPE.BUSINESS:
      return BUSINESS_ICON_ID
    case ICON_TYPE.PERSON:
      return PERSON_ICON_ID
    case ICON_TYPE.WALLET:
      return WALLET_ICON_ID
    case ICON_TYPE.AIRPLANE:
      return AIRPLANE_ICON_ID
    case ICON_TYPE.HEART:
      return HEART_ICON_ID
    case ICON_TYPE.CARD_WITH_CHECKMARK:
      return CARD_WITH_CHECKMARK_ICON_ID
    case ICON_TYPE.GAVEL:
      return GAVEL_ICON_ID
    case ICON_TYPE.ELECTION:
      return ELECTION_ICON_ID
    case ICON_TYPE.SCALE:
      return SCALE_ICON_ID
    case ICON_TYPE.SPRIG:
      return SPRIG_ICON_ID
    default:
      return ''
  }
}

export const iconTypeToSVG = (iconType: string) => {
  switch (iconType) {
    case ICON_TYPE.RECEIPT:
      return <Receipt />
    case ICON_TYPE.CAR:
      return <Car />
    case ICON_TYPE.FILE_TRAY_FULL:
      return <FileTrayFull />
    case ICON_TYPE.READER:
      return <Reader />
    case ICON_TYPE.MAIL:
      return <Mail />
    case ICON_TYPE.CELLULAR:
      return <Cellular />
    case ICON_TYPE.HOME_WITH_CAR:
      return <Home />
    case ICON_TYPE.LOCK_CLOSED:
      return <LockClosed />
    case ICON_TYPE.PEOPLE:
      return <People />
    case ICON_TYPE.SCHOOL:
      return <School />
    case ICON_TYPE.LOG_OUT:
      return <LogOut />
    case ICON_TYPE.PERSON:
      return <Person />
    case ICON_TYPE.WALLET:
      return <Wallet />
    case ICON_TYPE.BUSINESS:
      return <Business />
    case ICON_TYPE.AIRPLANE:
      return <Airplane />
    case ICON_TYPE.HEART:
      return <Heart />
    case ICON_TYPE.CARD_WITH_CHECKMARK:
      return <CardWithCheckmark />
    case ICON_TYPE.GAVEL:
      return <Gavel />
    case ICON_TYPE.ELECTION:
      return <Election />
    case ICON_TYPE.SCALE:
      return <Scale />
    case ICON_TYPE.SPRIG:
      return <Sprig />
    default:
      return undefined
  }
}
