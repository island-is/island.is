import {
  ApplicationCard,
  ApplicationResponseDtoStatusEnum,
} from '@/graphql/types/schema'

interface SortedApplication {
  incomplete: ApplicationCard[]
  inProgress: ApplicationCard[]
  completed: ApplicationCard[]
}

export const sortApplicationsStatus = (
  applications: ApplicationCard[],
): SortedApplication => {
  const incomplete: ApplicationCard[] = []
  const inProgress: ApplicationCard[] = []
  const completed: ApplicationCard[] = []

  applications.forEach((application) => {
    if (
      application.status === ApplicationResponseDtoStatusEnum.Draft ||
      application.status === ApplicationResponseDtoStatusEnum.Notstarted
    ) {
      incomplete.push(application)
    } else if (
      application.status === ApplicationResponseDtoStatusEnum.Inprogress
    ) {
      inProgress.push(application)
    } else {
      completed.push(application)
    }
  })

  return {
    incomplete,
    inProgress,
    completed,
  }
}
