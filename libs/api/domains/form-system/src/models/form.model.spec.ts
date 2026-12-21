import {
  GraphQLSchemaBuilderModule,
  GraphQLSchemaFactory,
  Query,
  Resolver,
} from '@nestjs/graphql'
import { Test } from '@nestjs/testing'
import { graphql } from 'graphql'
import { FormResponseDtoFromJSON } from '@island.is/clients/form-system'
import { Form, FormResponse } from './form.model'

@Resolver(() => Form)
class TestFormResolver {
  @Query(() => Form)
  form(): Partial<Form> {
    return {}
  }

  @Query(() => FormResponse)
  response(): Partial<FormResponse> {
    return {}
  }
}

it('returns a derived revision reference as a UUID string', async () => {
  const module = await Test.createTestingModule({
    imports: [GraphQLSchemaBuilderModule],
  }).compile()
  try {
    const schema = await module
      .get(GraphQLSchemaFactory)
      .create([TestFormResolver])
    const derivedFrom = '93e9908d-4c36-4629-9c35-27287a608cf2'
    const result = await graphql({
      schema,
      source: '{ form { derivedFrom } }',
      rootValue: { form: { derivedFrom } },
    })

    expect(result.errors).toBeUndefined()
    expect(result.data?.form).toEqual({ derivedFrom })
  } finally {
    await module.close()
  }
})

it.each(['CHECKBOX', 'FILE'])(
  'preserves populated %s labels through the REST client and JSON sample schema',
  async (fieldType) => {
    const module = await Test.createTestingModule({
      imports: [GraphQLSchemaBuilderModule],
    }).compile()
    try {
      const schema = await module
        .get(GraphQLSchemaFactory)
        .create([TestFormResolver])
      const label = { is: 'Heiti', en: 'Label' }
      const response = FormResponseDtoFromJSON({
        jsonSample: {
          fields: [
            {
              fieldType,
              values: [
                {
                  order: 0,
                  json: { value: 'item-1' },
                  displayMetadata: { label },
                },
              ],
            },
          ],
        },
      })
      const result = await graphql({
        schema,
        source: `{
              response {
                jsonSample {
                  fields {
                    fieldType
                    values {
                      order
                      json { value }
                      displayMetadata { label { is en } }
                    }
                  }
                }
              }
            }`,
        rootValue: { response },
      })

      expect(result.errors).toBeUndefined()
      expect(result.data?.response).toEqual({
        jsonSample: {
          fields: [
            {
              fieldType,
              values: [
                {
                  order: 0,
                  json: { value: 'item-1' },
                  displayMetadata: { label },
                },
              ],
            },
          ],
        },
      })
    } finally {
      await module.close()
    }
  },
)
