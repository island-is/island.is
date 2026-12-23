import { CONTACT_EMAIL_MAX_LENGTH, isValidContactEmail } from './contactEmail'

describe('isValidContactEmail', () => {
  it.each([
    'umsokn@example.com',
    'first.last+tag@sub.example.com',
    'umsokn@félag.example',
    'umsokn@mail-server.example.com',
  ])('accepts %s', (value) => {
    expect(isValidContactEmail(value)).toBe(true)
  })

  it.each([
    '',
    'umsokn',
    'umsokn@',
    '@example.com',
    'umsokn@example',
    'umsokn@example.',
    'umsokn@@example.com',
    'um sokn@example.com',
    'umsókn@example.com',
    'a@example.com, b@example.com',
    'umsokn@example.com,',
    'umsokn@example.com/b',
    'a..b@example.com',
    '.umsokn@example.com',
    'umsokn.@example.com',
    'umsokn@-example.com',
    'umsokn@example-.is',
    'umsokn@example..is',
  ])('refuses %p', (value) => {
    expect(isValidContactEmail(value)).toBe(false)
  })

  it('refuses an address over the length limit', () => {
    const local = 'a'.repeat(CONTACT_EMAIL_MAX_LENGTH)
    expect(isValidContactEmail(`${local}@example.com`)).toBe(false)
  })
})
