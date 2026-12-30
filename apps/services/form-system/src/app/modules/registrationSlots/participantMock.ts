import { randomInt } from 'crypto'

const firstNames = [
  'Anna',
  'Bjarni',
  'Guðrún',
  'Jón',
  'Katrín',
  'Ólafur',
  'Sigríður',
  'Þórður',
]
const lastNames = [
  'Jónsdóttir',
  'Sigurðsson',
  'Gunnarsdóttir',
  'Magnússon',
  'Ólafsdóttir',
  'Einarsson',
]

const pick = <T>(items: T[]) => items[randomInt(items.length)]

// Test applications outside production get made-up participants so a
// registration can be tested without looking up real people.
export const shouldMockParticipants = (isTest: boolean) =>
  isTest === true && process.env.name !== 'prod'

export const mockParticipant = () => ({
  nationalId: Array.from({ length: 10 }, () => randomInt(10)).join(''),
  name: `${pick(firstNames)} ${pick(lastNames)} (mock)`,
})
