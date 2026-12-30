import React, { FC, useEffect, useState } from 'react'

import { useParams, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@apollo/client'
import isEmpty from 'lodash/isEmpty'
import isObject from 'lodash/isObject'
import {
  CREATE_APPLICATION,
  APPLICATION_CARDS,
  GET_ORGANIZATIONS,
} from '@island.is/application/graphql'
import {
  Text,
  Box,
  Page,
  Button,
  GridContainer,
} from '@island.is/island-ui/core'
import { coreMessages, getTypeFromSlug } from '@island.is/application/core'
import { ApplicationList } from '@island.is/application/ui-components'
import {
  ErrorShell,
  DelegationsScreen,
  useApplicationNamespaces,
  useApplicationTypeSettings,
  ApplicationTypeBanners,
} from '@island.is/application/ui-shell'
import { useLocale, useLocalizedQuery } from '@island.is/localization'

import { ApplicationLoading } from '../components/ApplicationsLoading/ApplicationLoading'
import { useSdfRolloutRedirect } from '../hooks/useSdfRolloutRedirect'
import {
  findProblemInApolloError,
  ProblemType,
} from '@island.is/shared/problem'
import { getApplicationTemplateByTypeId } from '@island.is/application/template-loader'
import {
  Application,
  ApplicationCard,
  ApplicationContext,
  ApplicationStateSchema,
  ApplicationStatus,
  ApplicationTemplate,
  ApplicationTypes,
} from '@island.is/application/types'
import { EventObject } from 'xstate'
import { Organization } from '@island.is/shared/types'

type UseParams = {
  slug: string
}

const mockApplicationFromTypeId = (typeId: ApplicationTypes): Application => ({
  id: '',
  state: '',
  applicant: '',
  assignees: [],
  applicantActors: [],
  typeId,
  modified: new Date(),
  created: new Date(),
  answers: {},
  externalData: {},
  status: ApplicationStatus.IN_PROGRESS,
})

export const Applications: FC<React.PropsWithChildren<unknown>> = () => {
  const { slug } = useParams() as UseParams
  const navigate = useNavigate()
  const { formatMessage } = useLocale()
  const type = getTypeFromSlug(slug)

  const { search } = useLocation()

  const query = React.useMemo(() => new URLSearchParams(search), [search])
  const [delegationsChecked, setDelegationsChecked] = useState(
    !!query.get('delegationChecked'),
  )
  const [template, setTemplate] = useState<
    | ApplicationTemplate<
        ApplicationContext,
        ApplicationStateSchema<EventObject>,
        EventObject
      >
    | undefined
  >(undefined)

  const queryParam = template?.initialQueryParameter
    ? query.get(template?.initialQueryParameter)
    : null

  useApplicationNamespaces(type)
  const { banners } = useApplicationTypeSettings(type)

  const { data, loading, error, refetch } = useLocalizedQuery(
    APPLICATION_CARDS,
    {
      variables: {
        input: {
          typeId: type,
          excludeHiddenFromApplicationSystemOverview: true,
        },
      },
      skip: !type && !delegationsChecked,
      fetchPolicy: 'cache-and-network',
    },
  )

  const { data: orgData, loading: loadingOrg } = useLocalizedQuery(
    GET_ORGANIZATIONS,
    {
      fetchPolicy: 'cache-and-network',
    },
  )

  // Redirect a percentage of users starting this application to its SDF
  // version (when enabled and they have no in-progress legacy application),
  // once the delegation screen has had its say.
  const { redirecting } = useSdfRolloutRedirect(
    slug,
    data?.ApplicationSystemCard,
    loading,
    delegationsChecked,
  )

  const mappedOrganizations = (data?.ApplicationSystemCard ?? []).map(
    (card: ApplicationCard) => {
      const org = orgData?.getOrganizations?.items.find(
        (org: Organization) => org.id === card.orgContentfulId,
      )
      return {
        ...org,
        slug: card.org ?? '',
      }
    },
  )

  const [
    createApplicationMutation,
    { error: createError, loading: createLoading },
  ] = useMutation(CREATE_APPLICATION, {
    onCompleted({ createApplication }) {
      if (slug) {
        navigate(`../${slug}/${createApplication.id}`)
      }
    },
  })

  const createApplication = () => {
    createApplicationMutation({
      variables: {
        input: {
          typeId: type,
          initialQuery: queryParam,
        },
      },
    })
  }

  useEffect(() => {
    const getTemplate = async () => {
      if (type && !template) {
        const appliTemplate = await getApplicationTemplateByTypeId(type)
        if (appliTemplate) {
          setTemplate(appliTemplate)
        }
      }
    }
    getTemplate().catch(console.error)
  }, [type, template])

  useEffect(() => {
    if (
      type &&
      data &&
      isEmpty(data.ApplicationSystemCard) &&
      delegationsChecked &&
      !redirecting
    ) {
      createApplication()
    }
  }, [type, data, delegationsChecked, redirecting])

  if (redirecting || loading || loadingOrg) {
    return <ApplicationLoading />
  }

  if (!template) {
    return <ErrorShell errorType="notExist" />
  }

  if (!type || error) {
    const foundError = findProblemInApolloError(error as any, [
      ProblemType.BAD_SUBJECT,
    ])

    const isBadSubject = foundError?.type === ProblemType.BAD_SUBJECT

    if (slug && isBadSubject && type && !delegationsChecked) {
      return (
        <DelegationsScreen
          slug={slug}
          alternativeSubjects={foundError.alternativeSubjects}
          checkDelegation={setDelegationsChecked}
        />
      )
    }
    if (isBadSubject) {
      return <ErrorShell errorType="badSubject" />
    }
    return <ErrorShell errorType="notExist" />
  }

  if (createError) {
    return (
      <ErrorShell
        title={formatMessage(coreMessages.createErrorApplication)}
        subTitle={formatMessage(coreMessages.createErrorApplicationMessage, {
          type,
        })}
        description=""
      />
    )
  }

  if (!delegationsChecked && type && slug) {
    return (
      <DelegationsScreen checkDelegation={setDelegationsChecked} slug={slug} />
    )
  }

  const numberOfApplicationsInDraft = data?.ApplicationSystemCard.filter(
    (x: ApplicationCard) => x.status === 'draft',
  ).length

  const shouldRenderNewApplicationButton =
    template.allowMultipleApplicationsInDraft === undefined
      ? true
      : template.allowMultipleApplicationsInDraft ||
        numberOfApplicationsInDraft < 1

  const getTemplateName = () => {
    if (typeof template.name === 'function') {
      const returnValue = template.name(mockApplicationFromTypeId(type))
      if (
        isObject(returnValue) &&
        'value' in returnValue &&
        'name' in returnValue
      ) {
        return formatMessage(returnValue.name, {
          value: returnValue.value,
        })
      }
      return formatMessage(returnValue)
    }
    return formatMessage(template.name)
  }

  return (
    <Page>
      <ApplicationTypeBanners banners={banners} />
      <GridContainer>
        {!loading && !loadingOrg && !isEmpty(data?.ApplicationSystemCard) && (
          <Box marginBottom={5}>
            <Box
              marginTop={5}
              marginBottom={5}
              justifyContent="spaceBetween"
              display="flex"
              flexDirection={['column', 'row']}
            >
              <Text variant="h1">
                {template.applicationText
                  ? formatMessage(template.applicationText)
                  : getTemplateName()}
              </Text>
              {shouldRenderNewApplicationButton ? (
                <Box marginTop={[2, 0]}>
                  <Button
                    onClick={createApplication}
                    loading={createLoading}
                    disabled={createLoading}
                    data-testid="create-new-application"
                  >
                    {template.newApplicationButtonLabel
                      ? formatMessage(template.newApplicationButtonLabel)
                      : formatMessage(coreMessages.newApplication)}
                  </Button>
                </Box>
              ) : null}
            </Box>

            {data?.ApplicationSystemCard && (
              <ApplicationList
                applications={data.ApplicationSystemCard}
                organizations={mappedOrganizations as Organization[]}
                onClick={(applicationUrl) => navigate(`../${applicationUrl}`)}
                refetch={refetch}
              />
            )}
          </Box>
        )}
      </GridContainer>
    </Page>
  )
}
