import { excludeValuesInOtherRows } from './speechTherapyWaitingListRegistrationUtils'

describe('excludeValuesInOtherRows', () => {
  it('removes values chosen in other rows but keeps the value of the current row', () => {
    const options = [
      { value: 'is', label: 'Íslenska' },
      { value: 'en', label: 'English' },
      { value: 'pl', label: 'Polski' },
    ]

    expect(excludeValuesInOtherRows(options, ['is', 'en'], 0)).toEqual([
      { value: 'is', label: 'Íslenska' },
      { value: 'pl', label: 'Polski' },
    ])
  })
})
