export const CONTACT_EMAIL_MAX_LENGTH = 320

// One address whose part before the @ is plain ASCII, as DMR requires
// (its mail service cannot deliver to other addresses): characters
// separated by single dots. The domain is two or more labels of letters,
// digits and inner hyphens, and may be non-ASCII. DMR checks again and
// answers 400.
const LOCAL_ATOM = "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+"
const DOMAIN_LABEL =
  '[\\p{L}\\p{M}\\p{N}](?:[\\p{L}\\p{M}\\p{N}-]*[\\p{L}\\p{M}\\p{N}])?'
const CONTACT_EMAIL_PATTERN = new RegExp(
  `^${LOCAL_ATOM}(?:\\.${LOCAL_ATOM})*@${DOMAIN_LABEL}(?:\\.${DOMAIN_LABEL})+$`,
  'u',
)

export const isValidContactEmail = (value: string): boolean =>
  value.length <= CONTACT_EMAIL_MAX_LENGTH && CONTACT_EMAIL_PATTERN.test(value)
