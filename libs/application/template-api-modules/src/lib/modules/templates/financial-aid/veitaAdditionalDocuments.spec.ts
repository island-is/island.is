import { FAApplication } from '@island.is/application/templates/financial-aid'
import {
  AdditionalDocumentsValidationError,
  buildVeitaAdditionalDocumentsRequest,
} from './veitaAdditionalDocuments'

const createApplication = (
  additionalDocuments?: FAApplication['answers']['additionalDocuments'],
  municipalityCode: string | undefined = '1400',
) =>
  ({
    id: 'application-id',
    answers: { additionalDocuments },
    externalData: {
      nationalRegistry: { data: { address: { municipalityCode } } },
    },
  } as unknown as FAApplication)

const presign = async (key: string) => `https://s3/${key}`

describe('buildVeitaAdditionalDocumentsRequest', () => {
  it('sends every file as type other with its presigned url', async () => {
    const request = await buildVeitaAdditionalDocumentsRequest(
      createApplication({
        files: [
          { key: 'a', name: 'leigusamningur.pdf' },
          { key: 'b', name: 'skattframtal.pdf' },
        ],
        comment: '  Hér eru gögnin  ',
      }),
      presign,
    )

    expect(request).toEqual({
      municipalityCode: '1400',
      applicationSystemId: 'application-id',
      comment: 'Hér eru gögnin',
      files: [
        {
          presignedUrl: 'https://s3/a',
          type: 'other',
          fileName: 'leigusamningur.pdf',
        },
        {
          presignedUrl: 'https://s3/b',
          type: 'other',
          fileName: 'skattframtal.pdf',
        },
      ],
    })
  })

  it('leaves out an empty comment', async () => {
    const request = await buildVeitaAdditionalDocumentsRequest(
      createApplication({ files: [{ key: 'a', name: 'a.pdf' }], comment: ' ' }),
      presign,
    )

    expect(request).not.toHaveProperty('comment')
  })

  it.each([undefined, { files: [] }])(
    'refuses to send without files (%j)',
    async (additionalDocuments) => {
      await expect(
        buildVeitaAdditionalDocumentsRequest(
          createApplication(additionalDocuments),
          presign,
        ),
      ).rejects.toBeInstanceOf(AdditionalDocumentsValidationError)
    },
  )

  it('refuses to send a file without a presigned url', async () => {
    await expect(
      buildVeitaAdditionalDocumentsRequest(
        createApplication({ files: [{ key: 'a', name: 'a.pdf' }] }),
        async () => undefined,
      ),
    ).rejects.toBeInstanceOf(AdditionalDocumentsValidationError)
  })

  it('refuses to send without a municipality code', async () => {
    await expect(
      buildVeitaAdditionalDocumentsRequest(
        createApplication({ files: [{ key: 'a', name: 'a.pdf' }] }, ''),
        presign,
      ),
    ).rejects.toBeInstanceOf(AdditionalDocumentsValidationError)
  })
})
