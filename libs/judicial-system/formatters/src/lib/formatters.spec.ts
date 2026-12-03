import { TIME_FORMAT } from '@island.is/judicial-system/consts'
import {
  CaseAppealDecision,
  Gender,
  IndictmentSubtype,
  IndictmentSubtypeMap,
} from '@island.is/judicial-system/types'

import {
  applyDativeCaseToCourtName,
  applyGenitiveCaseToCourtName,
  buildInlineContentDisposition,
  capitalize,
  caseFileDownloadName,
  containsHtml,
  displayFirstPlusRemaining,
  formatAppeal,
  formatAppealCaseName,
  formatAppealDefendantNames,
  formatDate,
  formatDOB,
  formatGender,
  formatNationalId,
  formatPhoneNumber,
  formatRulingOrderPronouncedOrallyName,
  indictmentSubtypes,
  isNonBlank,
  normalizeAndFormatNationalId,
  normalizePersonAddress,
  readableIndictmentSubtypes,
  resolveAppealCaseName,
  sanitize,
  sanitizeZipEntryName,
  splitStringByComma,
  stripPdfExtension,
  trimOrUndefined,
} from './formatters'

describe('stripPdfExtension', () => {
  it('removes a trailing .pdf extension', () => {
    expect(stripPdfExtension('Greinargerð.pdf')).toBe('Greinargerð')
    expect(stripPdfExtension('Greinargerð.PDF')).toBe('Greinargerð')
  })

  it('leaves names without a pdf extension alone', () => {
    expect(stripPdfExtension('Greinargerð')).toBe('Greinargerð')
    expect(stripPdfExtension('skyrsla.docx')).toBe('skyrsla.docx')
  })
})

describe('caseFileDownloadName', () => {
  it('uses the original name when no display name is set', () => {
    expect(caseFileDownloadName('kkslsls.pdf')).toBe('kkslsls.pdf')
    expect(caseFileDownloadName('kkslsls.pdf', '  ')).toBe('kkslsls.pdf')
  })

  it('prefers the display name and restores a missing extension', () => {
    expect(caseFileDownloadName('kkslsls.pdf', 'Gagn')).toBe('Gagn.pdf')
    expect(caseFileDownloadName('kkslsls.pdf', 'Gagn.pdf')).toBe('Gagn.pdf')
  })
})

describe('sanitizeZipEntryName', () => {
  it('leaves ordinary names unchanged', () => {
    expect(sanitizeZipEntryName('Gagn.pdf')).toBe('Gagn.pdf')
  })

  it('removes traversal segments and directory separators', () => {
    expect(sanitizeZipEntryName('folder/../../outside.pdf')).toBe(
      'folder_outside.pdf',
    )
    expect(sanitizeZipEntryName('a\\b.pdf')).toBe('a_b.pdf')
  })

  it('replaces Windows-illegal characters and trailing dots/spaces', () => {
    expect(sanitizeZipEntryName('Skýrsla kl. 12:30')).toBe('Skýrsla kl. 12_30')
    expect(sanitizeZipEntryName('a?b*c.pdf')).toBe('a_b_c.pdf')
    expect(sanitizeZipEntryName('report. ')).toBe('report')
  })

  it('falls back when the name is only traversal', () => {
    expect(sanitizeZipEntryName('../..')).toBe('file')
  })

  it('prefixes Windows reserved device basenames', () => {
    expect(sanitizeZipEntryName('CON')).toBe('_CON')
    expect(sanitizeZipEntryName('con.pdf')).toBe('_con.pdf')
    expect(sanitizeZipEntryName('LPT1.txt')).toBe('_LPT1.txt')
  })
})

describe('buildInlineContentDisposition', () => {
  it('includes ASCII fallback and RFC 5987 filename*', () => {
    expect(buildInlineContentDisposition('Gagn.pdf')).toBe(
      `inline; filename="Gagn.pdf"; filename*=UTF-8''Gagn.pdf`,
    )
    expect(buildInlineContentDisposition('Á.pdf')).toBe(
      `inline; filename="_.pdf"; filename*=UTF-8''${encodeURIComponent(
        'Á.pdf',
      )}`,
    )
  })

  it('escapes backslashes and quotes in the ASCII fallback', () => {
    expect(buildInlineContentDisposition('a\\"b.pdf')).toBe(
      `inline; filename="a\\\\\\"b.pdf"; filename*=UTF-8''${encodeURIComponent(
        'a\\"b.pdf',
      )}`,
    )
  })

  it('percent-encodes RFC 8187 reserved characters in filename*', () => {
    expect(buildInlineContentDisposition('Á (1).pdf')).toBe(
      `inline; filename="_ (1).pdf"; filename*=UTF-8''%C3%81%20%281%29.pdf`,
    )
  })
})

describe('formatDate', () => {
  test('should return undefined if date parameter is undefined', () => {
    // Arrange
    const date2 = undefined

    // Act
    const time2 = formatDate(date2, TIME_FORMAT)

    // Assert
    expect(time2).toBeUndefined()
  })

  test('should return the time with 24h format', () => {
    // Arrange
    const date = '2020-09-10T09:36:57.287Z'
    const date2 = '2020-09-23T23:36:57.287Z'

    // Act
    const time = formatDate(date, TIME_FORMAT)
    const time2 = formatDate(date2, TIME_FORMAT)

    // Assert
    expect(time).toEqual('09:36')
    expect(time2).toEqual('23:36')
  })

  test('should shorten the day name if shortenDayName is set to true', () => {
    // Arrange
    const date = '2020-09-10T09:36:57.287Z'

    // Act
    const formattedDate = formatDate(date, 'PPPP', true)

    // Assert
    expect(formattedDate).toEqual('fimmtud. 10. september 2020')
  })
})

describe('formatPhoneNumber', () => {
  test('should format a phonenumber that does not have a hyphen', () => {
    // Arrange
    const phoneNumber = '1234567'

    // Act
    const formattedPhoneNumber = formatPhoneNumber(phoneNumber)

    // Assert
    expect(formattedPhoneNumber).toEqual('123-4567')
  })

  test('should format a phonenumber that does have a hyphen', () => {
    // Arrange
    const phoneNumber = '123-4567'

    // Act
    const formattedPhoneNumber = formatPhoneNumber(phoneNumber)

    // Assert
    expect(formattedPhoneNumber).toEqual('123-4567')
  })
})

describe('capitalize', () => {
  test('should return empty string if text is empty', () => {
    // Arrange
    const text = undefined as unknown as string

    // Act
    const r = capitalize(text)

    // Assert
    expect(r).toBe('')
  })
})

describe('formatGender', () => {
  test('should format male', () => {
    // Arrange
    const gender = Gender.MALE

    // Act
    const r = formatGender(gender)

    // Assert
    expect(r).toBe('Karl')
  })

  test('should format female', () => {
    // Arrange
    const gender = Gender.FEMALE

    // Act
    const r = formatGender(gender)

    // Assert
    expect(r).toBe('Kona')
  })

  test('should format other', () => {
    // Arrange
    const gender = Gender.OTHER

    // Act
    const r = formatGender(gender)

    // Assert
    expect(r).toBe('Kynsegin/Annað')
  })
})

describe('formatAppeal', () => {
  test('should format appeal', () => {
    // Arrange
    const appealDecision = CaseAppealDecision.APPEAL
    const stakeholder = 'Aðili'

    // Act
    const res = formatAppeal(appealDecision, stakeholder)

    // Assert
    expect(res).toBe(
      'Aðili lýsir því yfir að hann kæri úrskurðinn til Landsréttar.',
    )
  })

  test('should format acceptance', () => {
    // Arrange
    const appealDecision = CaseAppealDecision.ACCEPT
    const stakeholder = 'Aðili'

    // Act
    const res = formatAppeal(appealDecision, stakeholder)

    // Assert
    expect(res).toBe('Aðili unir úrskurðinum.')
  })

  test('should format postponement', () => {
    // Arrange
    const appealDecision = CaseAppealDecision.POSTPONE
    const stakeholder = 'Aðilar'

    // Act
    const res = formatAppeal(appealDecision, stakeholder)

    // Assert
    expect(res).toBe(
      'Aðilar lýsa því yfir að þeir taki sér lögbundinn kærufrest.',
    )
  })
})

describe('formatNationalId', () => {
  test('should format valid national id', () => {
    // Arrange
    const nationalId = '1234567890'

    // Act
    const res = formatNationalId(nationalId)

    // Assert
    expect(res).toBe('123456-7890')
  })

  test('should not format short', () => {
    // Arrange
    const nationalId = '1234567'

    // Act
    const res = formatNationalId(nationalId)

    // Assert
    expect(res).toBe('1234567')
  })

  test('should not format long', () => {
    // Arrange
    const nationalId = '12345678900'

    // Act
    const res = formatNationalId(nationalId)

    // Assert
    expect(res).toBe('12345678900')
  })

  test('should not format non-number', () => {
    // Arrange
    const nationalId = 'ekki skráð'

    // Act
    const res = formatNationalId(nationalId)

    // Assert
    expect(res).toBe('ekki skráð')
  })
})

describe('normalizeAndFormatNationalId', () => {
  test('should format national id with dash', () => {
    // Arrange
    const nationalId = '123456-7890'

    // Act
    const res = normalizeAndFormatNationalId(nationalId)

    // Assert
    expect(res).toEqual(['1234567890', '123456-7890'])
  })

  test('should format national id without dash', () => {
    // Arrange
    const nationalId = '1234567890'

    // Act
    const res = normalizeAndFormatNationalId(nationalId)

    // Assert
    expect(res).toEqual(['1234567890', '123456-7890'])
  })
})

describe('normalizePersonAddress', () => {
  test('should replace Ótilgreindu with ótilgreindu lögheimili', () => {
    expect(normalizePersonAddress('Ótilgreindu')).toEqual(
      'ótilgreindu lögheimili',
    )
  })

  test('should replace trimmed Ótilgreindu', () => {
    expect(normalizePersonAddress('  Ótilgreindu  ')).toEqual(
      'ótilgreindu lögheimili',
    )
  })

  test('should replace regardless of casing', () => {
    expect(normalizePersonAddress('ótilgreindu')).toEqual(
      'ótilgreindu lögheimili',
    )
    expect(normalizePersonAddress('ÓTILGREINDU')).toEqual(
      'ótilgreindu lögheimili',
    )
  })

  test('should leave other addresses unchanged', () => {
    expect(normalizePersonAddress('Aðalgata 1, 101 Reykjavík')).toEqual(
      'Aðalgata 1, 101 Reykjavík',
    )
  })

  test('should leave null and undefined unchanged', () => {
    expect(normalizePersonAddress(null)).toBeNull()
    expect(normalizePersonAddress(undefined)).toBeUndefined()
  })
})

describe('formatDOB', () => {
  it('should format a national id string for a valid national id', () => {
    // Arrange
    const nationalId = '1234567890'
    const noNationalId = false

    // Act
    const res = formatDOB(nationalId, noNationalId)

    // Assert
    expect(res).toBe('kt. 123456-7890')
  })

  it('should format a date of birth string when "does not have a national id" parameter is set', () => {
    // Arrange
    const nationalId = '12.12.2000'
    const noNationalId = true

    // Act
    const res = formatDOB(nationalId, noNationalId)

    // Assert
    expect(res).toBe('fd. 12.12.2000')
  })

  it('should return a "-" character when nationalId is not set', () => {
    // Arrange
    const nationalId = undefined
    const noNationalId = true

    // Act
    const res = formatDOB(nationalId, noNationalId)

    // Assert
    expect(res).toBe('-')
  })
})

describe('displayFirstPlusRemaining', () => {
  test('should handle undefined', () => {
    expect(displayFirstPlusRemaining(undefined)).toBe('')
  })

  test('should handle empty list', () => {
    expect(displayFirstPlusRemaining([])).toBe('')
  })

  test('should handle list with single entry', () => {
    expect(displayFirstPlusRemaining(['apple'])).toBe('apple')
  })

  test('should return first element plus how many are left in the list', () => {
    expect(displayFirstPlusRemaining(['apple', 'pear', 'orange'])).toBe(
      'apple +2',
    )
  })
})

describe('splitStringByComma', () => {
  test('should handle "apple" as input', () => {
    expect(splitStringByComma('apple')).toEqual(['apple'])
  })

  test.each(['apple, pear', 'apple pear', 'apple,pear'])(
    'should handle "%s" as input',
    (input) => {
      const result = splitStringByComma(input)

      expect(result).toHaveLength(2)
      expect(result).toEqual(['apple', 'pear'])
    },
  )
  test.each(['apple, pear, orange', 'apple pear orange'])(
    'should handle %s as input',
    (input) => {
      const result = splitStringByComma(input)

      expect(result).toHaveLength(3)
      expect(result).toEqual(['apple', 'pear', 'orange'])
    },
  )
})

describe('readableIndictmentSubtypes', () => {
  test('should return an empty list if no policeCaseNumber is provided', () => {
    const policeCaseNumbers: string[] = []
    const rawIndictmentSubtypes: IndictmentSubtypeMap = {
      '220-2020-202': [IndictmentSubtype.MAJOR_ASSAULT],
    }

    expect(
      readableIndictmentSubtypes(policeCaseNumbers, rawIndictmentSubtypes),
    ).toEqual([])
  })

  test('should return an empty list if rawIndictmentSubtype is not provided', () => {
    const policeCaseNumbers: string[] = ['220-2020-202']
    const rawIndictmentSubtypes = undefined

    expect(
      readableIndictmentSubtypes(policeCaseNumbers, rawIndictmentSubtypes),
    ).toEqual([])
  })

  test('should return a array of readable indictment subtypes if policeCaseNumbers and rawIndictmentSubtypes are provided', () => {
    const policeCaseNumbers: string[] = ['220-2020-202']
    const rawIndictmentSubtypes: IndictmentSubtypeMap = {
      '220-2020-202': [IndictmentSubtype.RAPE, IndictmentSubtype.THEFT],
    }

    expect(
      readableIndictmentSubtypes(policeCaseNumbers, rawIndictmentSubtypes),
    ).toEqual([
      indictmentSubtypes[IndictmentSubtype.RAPE],
      indictmentSubtypes[IndictmentSubtype.THEFT],
    ])
  })

  test('should remove duplicates from indictment subtypes', () => {
    const policeCaseNumbers: string[] = ['220-2020-202', '220-2020-203']
    const rawIndictmentSubtypes: IndictmentSubtypeMap = {
      '220-2020-202': [IndictmentSubtype.RAPE, IndictmentSubtype.THEFT],
      '220-2020-203': [IndictmentSubtype.RAPE, IndictmentSubtype.THEFT],
    }

    expect(
      readableIndictmentSubtypes(policeCaseNumbers, rawIndictmentSubtypes),
    ).toEqual([
      indictmentSubtypes[IndictmentSubtype.RAPE],
      indictmentSubtypes[IndictmentSubtype.THEFT],
    ])
  })
})

describe('sanitize', () => {
  test('should return empty string if text is empty', () => {
    // Arrange
    const text = ``

    // Act
    const r = sanitize(text)

    // Assert
    expect(r).toBe('')
  })

  test('should work with one instance of "', () => {
    // Arrange
    const text = `bla"bla.pdf`

    // Act
    const r = sanitize(text)

    // Assert
    expect(r).toBe('blabla.pdf')
  })

  test('should work with multiple instances of "', () => {
    // Arrange
    const text = `bla"bl"a.pdf`

    // Act
    const r = sanitize(text)

    // Assert
    expect(r).toBe('blabla.pdf')
  })
})

describe('containsHtml', () => {
  test('should detect html content', () => {
    expect(containsHtml('<p>fyrir umferðarlagabrot</p>')).toBe(true)
    expect(containsHtml('bla <strong>bla</strong> bla')).toBe(true)
    expect(containsHtml('bla<br />bla')).toBe(true)
  })

  test('should detect a list that contains no other markup', () => {
    // A list authored in the editor carries no <p>, so without ul/ol/li the
    // markup was rendered as literal text instead of as rich text.
    expect(containsHtml('<ul><li>eitt</li><li>tvö</li></ul>')).toBe(true)
    expect(containsHtml('<ol><li>eitt</li></ol>')).toBe(true)
  })

  test('should not detect plain text as html', () => {
    expect(containsHtml('fyrir umferðarlagabrot með því að hafa ekið')).toBe(
      false,
    )
    expect(containsHtml('mældur hraði < 90 km/klst')).toBe(false)
    expect(containsHtml('')).toBe(false)
  })

  test('should not detect angle-bracket placeholders as html', () => {
    expect(containsHtml('ökumaðurinn <nafn ökumanns> ók')).toBe(false)
    expect(containsHtml('með kennitöluna <kennitala>')).toBe(false)
    // Placeholders that merely start with a list tag's letters.
    expect(containsHtml('<liður 1> og <ólöglegur akstur>')).toBe(false)
  })
})

describe('formatAppealDefendantNames', () => {
  test('joins one, two and many names', () => {
    expect(formatAppealDefendantNames(['Jón'])).toBe('Jón')
    expect(formatAppealDefendantNames(['Jón', 'Guðrún'])).toBe('Jón og Guðrún')
    expect(formatAppealDefendantNames(['A', 'B', 'C'])).toBe('A, B og C')
  })

  test('skips empty names', () => {
    expect(formatAppealDefendantNames([null, 'Jón', '', undefined])).toBe('Jón')
  })
})

describe('formatAppealCaseName', () => {
  test('names the prosecution against the defendants', () => {
    expect(formatAppealCaseName(['Jóni Jónssyni'])).toBe(
      'Ákæruvaldið gegn Jóni Jónssyni',
    )
  })

  test('returns an empty string when no names are given', () => {
    expect(formatAppealCaseName([])).toBe('')
  })

  test('declines nominative names into þágufall when asked', () => {
    expect(
      formatAppealCaseName(['Jón Sigurður Jónsson'], { decline: true }),
    ).toBe('Ákæruvaldið gegn Jóni Sigurði Jónssyni')
  })
})

describe('resolveAppealCaseName', () => {
  test('prefers a stored case name', () => {
    expect(resolveAppealCaseName('Ákæruvaldið gegn Páli', ['Jón'])).toBe(
      'Ákæruvaldið gegn Páli',
    )
  })

  test('keeps an explicitly stored Ákæruvaldið name', () => {
    expect(resolveAppealCaseName('Ákæruvaldið', ['Jón'])).toBe('Ákæruvaldið')
  })

  test('builds the style-of-cause when the stored name is missing', () => {
    expect(resolveAppealCaseName(null, ['Jón Jónsson'])).toBe(
      'Ákæruvaldið gegn Jón Jónsson',
    )
  })

  test('returns an empty string when there is neither a stored name nor defendants', () => {
    expect(resolveAppealCaseName(null, [])).toBe('')
  })

  test('declines fallback names into þágufall when asked', () => {
    expect(
      resolveAppealCaseName(null, ['Jón Sigurður Jónsson'], { decline: true }),
    ).toBe('Ákæruvaldið gegn Jóni Sigurði Jónssyni')
  })
})

describe('applyDativeCaseToCourtName', () => {
  test('should return dative case if court name contains "dómur"', () => {
    // Arrange
    const courtName = 'Héraðsdómur Reykjavíkur'

    // Act
    const result = applyDativeCaseToCourtName(courtName)

    // Assert
    expect(result).toBe('Héraðsdómi Reykjavíkur')
  })

  test('should return the same court name if name does not contain "dómur"', () => {
    // Arrange
    const courtName = 'Bull'

    // Act
    const result = applyDativeCaseToCourtName(courtName)

    // Assert
    expect(result).toBe(courtName)
  })
})

describe('applyGenitiveCaseToCourtName', () => {
  test('should return genitive case if court name contains "dómur"', () => {
    expect(applyGenitiveCaseToCourtName('Héraðsdómur Reykjavíkur')).toBe(
      'Héraðsdóms Reykjavíkur',
    )
  })

  test('should return the same court name if name does not contain "dómur"', () => {
    expect(applyGenitiveCaseToCourtName('Bull')).toBe('Bull')
  })
})

// Shared so the court record previews the name the backend will store, rather
// than one name before pronouncing and another after.
describe('formatRulingOrderPronouncedOrallyName', () => {
  test('should name the ruling after the case and the date it was pronounced', () => {
    expect(
      formatRulingOrderPronouncedOrallyName(
        'S-123/2026',
        new Date('2026-11-12T10:00:00Z'),
      ),
    ).toBe('S-123/2026 Úrskurður 12.11.2026')
  })

  test('should tolerate a case with no court case number', () => {
    expect(
      formatRulingOrderPronouncedOrallyName(
        undefined,
        new Date('2026-11-12T10:00:00Z'),
      ),
    ).toBe('Úrskurður 12.11.2026')
  })
})

describe('isNonBlank', () => {
  test('rejects nullish and whitespace-only values', () => {
    expect(isNonBlank(undefined)).toBe(false)
    expect(isNonBlank(null)).toBe(false)
    expect(isNonBlank('')).toBe(false)
    expect(isNonBlank('   ')).toBe(false)
  })

  test('accepts strings with non-whitespace content', () => {
    expect(isNonBlank('a')).toBe(true)
    expect(isNonBlank('  a  ')).toBe(true)
  })
})

describe('trimOrUndefined', () => {
  test('omits nullish values', () => {
    expect(trimOrUndefined(undefined)).toBeUndefined()
    expect(trimOrUndefined(null)).toBeUndefined()
  })

  test('trims provided strings, including to empty', () => {
    expect(trimOrUndefined('  hello  ')).toBe('hello')
    expect(trimOrUndefined('   ')).toBe('')
  })
})
