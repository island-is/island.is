import { z } from 'zod'

import { defineConfig } from '@island.is/nest/config'

const MyPagesNotionConfigSchema = z.object({
  notionApiKey: z.string(),
  myPagesNavigationUrl: z.string(),
  myPagesPublicUrl: z.string(),
  graphqlUrl: z.string(),
  pageListDataSourceId: z.string(),
  changeHistoryDataSourceId: z.string(),
})

export const MyPagesNotionConfig = defineConfig({
  name: 'MyPagesNotionConfig',
  schema: MyPagesNotionConfigSchema,
  load: (env) => ({
    notionApiKey: env.required('MY_PAGES_NOTION_IMPORT_API_KEY', ''),
    myPagesNavigationUrl: env.required(
      'MY_PAGES_NAVIGATION_URL',
      'http://localhost:4300/navigation.json',
    ),
    myPagesPublicUrl: env.required(
      'MY_PAGES_PUBLIC_URL',
      'https://beta.dev01.devland.is/minarsidur',
    ),
    graphqlUrl: env.required(
      'GRAPHQL_API_URL',
      'https://island.is/api/graphql',
    ),
    pageListDataSourceId: env.required(
      'NOTION_PAGE_LIST_DATA_SOURCE_ID',
      '6b05a767-01d6-8370-b306-87daa93604cc',
    ),
    changeHistoryDataSourceId: env.required(
      'NOTION_CHANGE_HISTORY_DATA_SOURCE_ID',
      'c115a767-01d6-8356-b77b-87b53d37055c',
    ),
  }),
})
