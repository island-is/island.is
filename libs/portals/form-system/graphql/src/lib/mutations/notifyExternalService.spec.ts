import { InMemoryCache } from '@apollo/client'
import { OperationTypeNode, visit } from 'graphql'
import { NOTIFY_EXTERNAL_SERVICE } from './notifyExternalService'

it.each(['vehicle', 'radio'])(
  'preserves %s value details and option metadata in the selected population response',
  (fieldType) => {
    const cache = new InMemoryCache({ addTypename: false })
    const query = visit(NOTIFY_EXTERNAL_SERVICE, {
      OperationDefinition: (node) => ({
        ...node,
        operation: OperationTypeNode.QUERY,
      }),
    })
    const value = {
      value: fieldType === 'radio' ? 'option-1' : null,
      label: fieldType === 'radio' ? { is: 'Valkostur', en: 'Option' } : null,
      propertyNumber: null,
      address: null,
      postalCode: null,
      municipality: null,
      registrationNumber: fieldType === 'vehicle' ? 'AB123' : null,
      model: fieldType === 'vehicle' ? 'Toyota Corolla' : null,
      color: fieldType === 'vehicle' ? { is: 'Blár', en: 'Blue' } : null,
    }
    const data = {
      notifyFormSystemExternalSystem: {
        operationSuccessful: true,
        populationOptions: [
          {
            isSelected: null,
            json: value,
            displayMetadata: {
              label: null,
              subLabel: null,
              tooltip:
                fieldType === 'radio' ? { is: 'Hjálp', en: 'Help' } : null,
            },
          },
        ],
        screen: null,
        screenError: null,
      },
    }
    cache.writeQuery({ query, data })

    expect(cache.readQuery({ query })).toEqual(data)
  },
)
