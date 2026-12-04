import { render, screen } from '@testing-library/react'

import {
  CaseType,
  type Defendant,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { mockCase } from '@island.is/judicial-system-web/src/utils/mocks'
import {
  FormContextWrapper,
  IntlProviderWrapper,
} from '@island.is/judicial-system-web/src/utils/testHelpers'

import { InformationForDefendant } from './InformationForDefendant'

jest.mock('@island.is/judicial-system-web/src/utils/hooks/useVerdict', () => ({
  __esModule: true,
  default: () => ({ setAndSendVerdictToServer: jest.fn() }),
}))

const districtCourtLabels = [
  'Leiðbeiningar um endurupptöku útivistarmála',
  'Upplýsingar um áfrýjun til Landsréttar og áfrýjunarfresti',
  'Þýðing skilorðsbundinnar refsingar og skilorðsrofs',
  'Þýðing sviptingar ökuréttinda',
  'Þýðing vararefsingar fésekta',
  'Upplýsingar um skilyrði og umsókn um samfélagsþjónustu',
  'Upplýsingar um greiðslu sekta, sakarkostnaðar og bóta',
  'Upplýsingar um upptöku peninga og muna',
]

const defendant = {
  id: 'defendant_id',
  verdict: { id: 'verdict_id' },
} as Defendant

describe('InformationForDefendant', () => {
  it('renders the district-court information blocks and not the Supreme Court one', () => {
    render(
      <IntlProviderWrapper>
        <FormContextWrapper theCase={mockCase(CaseType.INDICTMENT)}>
          <InformationForDefendant defendant={defendant} />
        </FormContextWrapper>
      </IntlProviderWrapper>,
    )

    const checkboxes = districtCourtLabels.map((name) =>
      screen.getByRole('checkbox', { name }),
    )

    expect(screen.getAllByRole('checkbox')).toHaveLength(checkboxes.length)
    checkboxes.slice(1).forEach((checkbox, index) => {
      expect(
        checkboxes[index].compareDocumentPosition(checkbox) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })
    expect(
      screen.queryByRole('checkbox', {
        name: 'Upplýsingar um áfrýjun til Hæstaréttar og áfrýjunarfresti',
      }),
    ).not.toBeInTheDocument()
  })
})
