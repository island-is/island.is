import isCircular from 'is-circular'
import {
  createShowsGenericListTag,
  extractClickableGenericListIds,
  extractProjectSubpageClickableGenericListIds,
  pruneEntryHyperlink,
} from './utils'

describe('pruning entry hyperlink nodes', () => {
  it('should handle article content types correctly', () => {
    const articleSlug = 'some-slug'
    const node = {
      data: {
        target: {
          sys: {
            contentType: {
              sys: {
                id: 'article',
              },
            },
          },
          fields: {
            slug: articleSlug,
          },
        },
      },
    }

    pruneEntryHyperlink(node)

    expect(node.data.target.fields.slug).toBe(articleSlug)
  })

  it('should handle organization page content types correctly', () => {
    const organizationPageSlug = 'some-slug'
    const node = {
      data: {
        target: {
          sys: {
            contentType: {
              sys: {
                id: 'organizationPage',
              },
            },
          },
          fields: {
            slug: organizationPageSlug,
          },
        },
      },
    }

    pruneEntryHyperlink(node)

    expect(node.data.target.fields.slug).toBe(organizationPageSlug)
  })

  it('should handle organizationSubpage content types correctly', () => {
    const organizationSubpageSlug = 'some-slug'
    const organizationPageSlug = 'some-other-slug'

    const node = {
      data: {
        target: {
          sys: {
            contentType: {
              sys: {
                id: 'organizationSubpage',
              },
            },
          },
          fields: {
            slug: organizationSubpageSlug,
            organizationPage: {
              sys: {
                contentType: {
                  sys: {
                    id: 'organizationPage',
                  },
                },
              },
              fields: {
                slug: organizationPageSlug,
              },
            },
          },
        },
      },
    }

    pruneEntryHyperlink(node)

    expect(node.data.target.fields.organizationPage.fields.slug).toBe(
      organizationPageSlug,
    )
    expect(node.data.target.fields.slug).toBe(organizationSubpageSlug)
  })

  it('should handle organizationParentSubpage content types correctly', () => {
    const organizationParentSubpageSlug = 'some-slug'
    const organizationPageSlug = 'some-other-slug'

    const node = {
      data: {
        target: {
          sys: {
            contentType: {
              sys: {
                id: 'organizationParentSubpage',
              },
            },
          },
          fields: {
            slug: organizationParentSubpageSlug,
            organizationPage: {
              sys: {
                contentType: {
                  sys: {
                    id: 'organizationPage',
                  },
                },
              },
              fields: {
                slug: organizationPageSlug,
              },
            },
          },
        },
      },
    }

    pruneEntryHyperlink(node)

    expect(node.data.target.fields.organizationPage.fields.slug).toBe(
      organizationPageSlug,
    )
    expect(node.data.target.fields.slug).toBe(organizationParentSubpageSlug)
  })

  it.each(['projectSubpage', 'projectParentSubpage'])(
    'should keep the project page slug for %s content types',
    (contentTypeId) => {
      const projectPage = {
        sys: { contentType: { sys: { id: 'projectPage' } } },
        fields: {
          slug: 'project-slug',
          content: { nodeType: 'document', content: [] },
        },
      }
      const node = {
        data: {
          target: {
            sys: { contentType: { sys: { id: contentTypeId } } },
            fields: {
              slug: 'subpage-slug',
              projectPage,
              content: { nodeType: 'document', content: [] },
            },
          },
        },
      }

      pruneEntryHyperlink(node)

      expect(node.data.target.fields.slug).toBe('subpage-slug')
      expect(node.data.target.fields.projectPage.fields).toEqual({
        slug: 'project-slug',
      })
      expect(node.data.target.fields).not.toHaveProperty('content')
    },
  )

  it('should handle subArticle content types correctly', () => {
    const subArticleSlug = 'some-slug'
    const articleSlug = 'some-other-slug'

    const parentArticle = {
      sys: {
        contentType: {
          sys: {
            id: 'article',
          },
        },
      },
      fields: {
        slug: articleSlug,
        subArticles: [] as unknown[],
      },
    }

    const node = {
      nodeType: 'entry-hyperlink',
      data: {
        target: {
          sys: {
            contentType: {
              sys: {
                id: 'subArticle',
              },
            },
          },
          fields: {
            slug: subArticleSlug,
            parent: parentArticle,
          },
        },
      },
    }

    // Create a circular structure
    parentArticle.fields.subArticles.push(node.data.target)

    pruneEntryHyperlink(node)

    // Article and subarticle slug values should still be the same
    expect(node.data.target.fields.parent.fields.slug).toBe(articleSlug)
    expect(node.data.target.fields.slug).toBe(subArticleSlug)

    // It should not have a circular structure
    expect(isCircular(node)).toBeFalsy()
  })

  it('should handle deeply nested organizationSubpage entry-hyperlink references', () => {
    const organizationPageSlug = 'some-slug'
    const organizationSubpageSlug = 'some-other-slug'

    const organizationPage = {
      sys: {
        contentType: {
          sys: {
            id: 'organizationPage',
          },
        },
      },
      fields: {
        slug: organizationPageSlug,
        slices: [
          {
            sys: {
              contentType: {
                sys: {
                  id: 'oneColumnText',
                },
              },
            },
            fields: {
              content: [
                {
                  nodeType: 'entry-hyperlink',
                  data: {
                    target: {
                      sys: {
                        contentType: {
                          sys: {
                            id: 'organizationSubpage',
                          },
                        },
                      },
                      fields: {
                        organizationPage: null as unknown,
                        slug: organizationSubpageSlug,
                        slices: [
                          {
                            sys: {
                              contentType: {
                                sys: {
                                  id: 'oneColumnText',
                                },
                              },
                            },
                            fields: {
                              content: {
                                nodeType: 'entry-hyperlink',
                                data: {
                                  target: {
                                    sys: {
                                      contentType: {
                                        sys: {
                                          id: 'organizationSubpage',
                                        },
                                      },
                                    },
                                    fields: {
                                      organizationPage: null as unknown,
                                    },
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            },
          },
        ],
      },
    }

    const node = organizationPage.fields.slices[0].fields.content[0]
    const nestedNode = node.data.target.fields.slices[0].fields.content

    // Create a circular structure
    node.data.target.fields.organizationPage = organizationPage
    nestedNode.data.target.fields.organizationPage = organizationPage

    pruneEntryHyperlink(organizationPage.fields.slices[0].fields.content[0])

    // The circular structure should be gone
    expect(isCircular(node)).toBeFalsy()

    // The slug fields should be the same as they used to be
    expect(
      (node.data.target.fields.organizationPage as typeof organizationPage)
        .fields.slug,
    ).toBe(organizationPageSlug)
    expect(node.data.target.fields.slug).toBe(organizationSubpageSlug)
  })
})

describe('extractClickableGenericListIds', () => {
  const list = (id: string, itemType: string) => ({
    sys: { id, contentType: { sys: { id: 'genericList' } } },
    fields: { itemType },
  })

  it('finds clickable lists in slices and embedded in the description', () => {
    expect(
      extractClickableGenericListIds({
        slices: [
          list('slice-list', 'Clickable'),
          list('non-clickable-list', 'Non-clickable'),
          { sys: { id: 'other', contentType: { sys: { id: 'html' } } } },
        ],
        bottomSlices: [list('bottom-list', 'Clickable')],
        description: {
          nodeType: 'document',
          content: [
            {
              nodeType: 'embedded-entry-block',
              data: { target: list('embedded-list', 'Clickable') },
            },
            {
              nodeType: 'paragraph',
              content: [
                {
                  // Lists on pages that are only linked to are not shown on this page
                  nodeType: 'entry-hyperlink',
                  data: { target: list('linked-list', 'Clickable') },
                },
              ],
            },
          ],
        },
      }),
    ).toEqual(['bottom-list', 'slice-list', 'embedded-list'])
  })

  const textSlice = (listId: string) => ({
    sys: { id: 'text', contentType: { sys: { id: 'oneColumnText' } } },
    fields: {
      content: {
        nodeType: 'document',
        content: [
          {
            nodeType: 'embedded-entry-block',
            data: { target: list(listId, 'Clickable') },
          },
        ],
      },
    },
  })

  const description = {
    nodeType: 'document',
    content: [
      {
        nodeType: 'embedded-entry-block',
        data: { target: list('description-list', 'Clickable') },
      },
    ],
  }

  it('finds lists embedded in text slices', () => {
    expect(
      extractClickableGenericListIds({ slices: [textSlice('text-list')] }),
    ).toEqual(['text-list'])
  })

  it('does not find lists embedded in bottom slices, whose content the page does not fetch', () => {
    expect(
      extractClickableGenericListIds({
        bottomSlices: [textSlice('bottom-text-list')],
      }),
    ).toEqual([])
  })

  it('finds lists embedded in accordion items that show their content', () => {
    const accordion = (type: string, listId: string) => ({
      sys: { contentType: { sys: { id: 'accordionSlice' } } },
      fields: { type, accordionItems: [textSlice(listId)] },
    })
    expect(
      extractClickableGenericListIds({
        slices: [
          accordion('accordion', 'accordion-list'),
          accordion('accordion_minimal', 'minimal-list'),
          // The other variants only show a line of text from each item
          accordion('category_card', 'category-card-list'),
          accordion('CTA', 'cta-list'),
        ],
      }),
    ).toEqual(['accordion-list', 'minimal-list'])
  })

  it('finds lists in accordions embedded in the description and text slices', () => {
    const embeddedAccordion = (type: string, listId: string) => ({
      nodeType: 'embedded-entry-block',
      data: {
        target: {
          sys: { contentType: { sys: { id: 'accordionSlice' } } },
          fields: { type, accordionItems: [textSlice(listId)] },
        },
      },
    })
    expect(
      extractClickableGenericListIds({
        slices: [
          {
            sys: { contentType: { sys: { id: 'oneColumnText' } } },
            fields: {
              content: {
                nodeType: 'document',
                content: [embeddedAccordion('accordion', 'text-list')],
              },
            },
          },
        ],
        description: {
          nodeType: 'document',
          content: [
            embeddedAccordion('accordion_minimal', 'description-list'),
            // Only shows a line of text from each item
            embeddedAccordion('CTA', 'cta-list'),
          ],
        },
      }),
    ).toEqual(['text-list', 'description-list'])
  })

  it('handles entries that reference each other in a cycle', () => {
    const text: {
      sys: unknown
      fields: { content: unknown }
    } = {
      sys: { contentType: { sys: { id: 'oneColumnText' } } },
      fields: { content: null },
    }
    text.fields.content = {
      nodeType: 'document',
      content: [
        { nodeType: 'embedded-entry-block', data: { target: text } },
        {
          nodeType: 'embedded-entry-block',
          data: { target: list('cycle-list', 'Clickable') },
        },
      ],
    }
    expect(extractClickableGenericListIds({ slices: [text] })).toEqual([
      'cycle-list',
    ])
  })

  it('does not find lists in two column text, which only renders html', () => {
    expect(
      extractClickableGenericListIds({
        slices: [
          {
            sys: { contentType: { sys: { id: 'twoColumnText' } } },
            fields: { leftContent: textSlice('left-list').fields.content },
          },
        ],
      }),
    ).toEqual([])
  })

  it('only finds lists in text slices and the description with the dropdown renderer', () => {
    expect(
      extractClickableGenericListIds({
        sliceCustomRenderer: 'SliceDropdown',
        slices: [list('hidden-list', 'Clickable'), textSlice('text-list')],
        description,
      }),
    ).toEqual(['text-list', 'description-list'])
  })

  it('only finds lists in text slices with the table of contents renderer', () => {
    expect(
      extractClickableGenericListIds({
        sliceCustomRenderer: 'SliceTableOfContents',
        slices: [list('hidden-list', 'Clickable'), textSlice('text-list')],
        description,
      }),
    ).toEqual(['text-list'])
  })

  it('returns each list once', () => {
    expect(
      extractClickableGenericListIds({
        slices: [list('a', 'Clickable'), list('a', 'Clickable')],
      }),
    ).toEqual(['a'])
  })
})

describe('extractProjectSubpageClickableGenericListIds', () => {
  const list = (id: string) => ({
    sys: { id, contentType: { sys: { id: 'genericList' } } },
    fields: { itemType: 'Clickable' },
  })

  const richText = (listId: string) => ({
    nodeType: 'document',
    content: [
      {
        nodeType: 'embedded-entry-block',
        data: { target: list(listId) },
      },
    ],
  })

  const textSlice = (listId: string) => ({
    sys: { id: 'text', contentType: { sys: { id: 'oneColumnText' } } },
    fields: { content: richText(listId) },
  })

  it('finds lists in the content, slices and bottom slices', () => {
    expect(
      extractProjectSubpageClickableGenericListIds({
        content: richText('content-list'),
        slices: [list('slice-list'), textSlice('text-list')],
        bottomSlices: [list('bottom-list'), textSlice('bottom-text-list')],
      }),
    ).toEqual([
      'bottom-list',
      'bottom-text-list',
      'slice-list',
      'text-list',
      'content-list',
    ])
  })

  it('only finds lists in text slices when slices are shown as tabs', () => {
    expect(
      extractProjectSubpageClickableGenericListIds({
        renderSlicesAsTabs: true,
        content: richText('content-list'),
        slices: [list('hidden-list'), textSlice('tab-list')],
      }),
    ).toEqual(['tab-list', 'content-list'])
  })
})

describe('createShowsGenericListTag', () => {
  it('stores the link and title of the page the list is shown on', () => {
    const tag = createShowsGenericListTag('list', {
      href: '/s/landspitali/fraedsluefni',
      title: 'Fræðsluefni',
    })
    expect(tag).toMatchObject({ key: 'list', type: 'showsGenericList' })
    expect(JSON.parse(tag.value)).toEqual({
      href: '/s/landspitali/fraedsluefni',
      title: 'Fræðsluefni',
    })
  })
})
