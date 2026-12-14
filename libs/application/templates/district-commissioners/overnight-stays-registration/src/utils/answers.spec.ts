import {
  getAdvertisementUrls,
  hasActiveAdvertisement,
  stripUrlParameters,
} from './answers'

describe('answers', () => {
  it('keeps only the page of an advertisement URL', () => {
    expect(
      stripUrlParameters(
        ' https://www.airbnb.com/rooms/12345?adults=2&check_in=2026-07-01 ',
      ),
    ).toBe('https://www.airbnb.com/rooms/12345')
    expect(
      stripUrlParameters('https://www.booking.com/hotel/is/gisting.html#map'),
    ).toBe('https://www.booking.com/hotel/is/gisting.html')
    expect(stripUrlParameters('https://example.com/listing/')).toBe(
      'https://example.com/listing/',
    )
  })

  it('sends each advertisement once, without parameters', () => {
    expect(
      getAdvertisementUrls({
        advertisements: [
          { url: 'https://www.airbnb.com/rooms/12345?adults=2' },
          { url: 'https://www.airbnb.com/rooms/12345?source=share' },
          { url: '   ' },
          { url: 'https://www.booking.com/hotel/is/gisting.html?aid=1#map' },
        ],
      }),
    ).toEqual([
      'https://www.airbnb.com/rooms/12345',
      'https://www.booking.com/hotel/is/gisting.html',
    ])
  })

  it('reads whether the lodging has an active advertisement', () => {
    expect(hasActiveAdvertisement({})).toBe(true)
    expect(hasActiveAdvertisement({ noActiveAdvertisement: [] })).toBe(true)
    expect(hasActiveAdvertisement({ noActiveAdvertisement: ['true'] })).toBe(
      false,
    )
  })
})
