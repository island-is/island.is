import { InMemoryCache } from '@apollo/client'
import { GET_APPLICATION_JSON_SAMPLE } from './getApplicationJson'

it.each(['CHECKBOX', 'FILE'])(
  'includes populated %s labels in the downloadable JSON query',
  (fieldType) => {
    const cache = new InMemoryCache({ addTypename: false })
    const label = { is: 'Heiti', en: 'Label' }
    const variables = { input: { id: 'form-id' } }
    cache.writeQuery({
      query: GET_APPLICATION_JSON_SAMPLE,
      variables,
      data: {
        formSystemApplicationJsonSample: {
          jsonSample: {
            id: 'application-id',
            organizationNationalId: '0101302399',
            slug: 'example',
            formName: { is: 'Eyðublað', en: 'Form' },
            isTest: true,
            status: 'COMPLETED',
            submittedAt: null,
            fields: [
              {
                identifier: 'field',
                screenIdentifier: 'screen',
                screenTitle: null,
                fieldTitle: null,
                fieldType,
                fieldSettings: null,
                values: [
                  {
                    order: 0,
                    json: null,
                    displayMetadata: { label },
                  },
                ],
              },
            ],
          },
        },
      },
    })

    expect(
      cache.readQuery({ query: GET_APPLICATION_JSON_SAMPLE, variables }),
    ).toMatchObject({
      formSystemApplicationJsonSample: {
        jsonSample: {
          fields: [{ values: [{ displayMetadata: { label } }] }],
        },
      },
    })
  },
)
