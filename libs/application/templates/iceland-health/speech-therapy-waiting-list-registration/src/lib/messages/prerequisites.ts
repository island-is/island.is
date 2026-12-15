import { defineMessages } from 'react-intl'

export const prerequisitesMessages = {
  externalData: defineMessages({
    sectionTitle: {
      id: 'stwlr.application:prerequisites.externalData.sectionTitle',
      defaultMessage: 'Gagnaöflun',
      description: 'Data collection',
    },
    description: {
      id: 'stwlr.application:prerequisites.externalData.description',
      defaultMessage: 'Eftirfarandi upplýsingar verða sóttar rafrænt',
      description: 'The following information will be retrieved electronically',
    },
    nationalRegistryInformationTitle: {
      id: 'stwlr.application:prerequisites.externalData.nationalRegistryInformationTitle',
      defaultMessage: 'Upplýsingar frá Þjóðskrá',
      description: 'Information from Registers Iceland',
    },
    nationalRegistryInformationSubTitle: {
      id: 'stwlr.application:prerequisites.externalData.nationalRegistryInformationSubTitle',
      defaultMessage:
        'Nafn og kennitala barnsins, ásamt staðfestingu á forsjá.',
      description:
        'The child’s name and national ID, along with confirmation of custody.',
    },
    icelandHealthInformationTitle: {
      id: 'stwlr.application:prerequisites.externalData.icelandHealthInformationTitle',
      defaultMessage: 'Upplýsingar frá Sjúkratryggingum',
      description: 'Information from Iceland Health',
    },
    icelandHealthInformationSubTitle: {
      id: 'stwlr.application:prerequisites.externalData.icelandHealthInformationSubTitle',
      defaultMessage:
        'Staða skráningar barnsins á miðlægum biðlista talmeinaþjónustu.',
      description:
        'The status of the child’s registration on the central speech therapy waiting list.',
    },
    checkboxProvider: {
      id: 'stwlr.application:prerequisites.externalData.checkboxProvider',
      defaultMessage:
        'Ég skil að ofangreindra upplýsinga verður aflað í umsóknarferlinu',
      description:
        'I understand that the above information will be collected during the application process',
    },
  }),
  children: defineMessages({
    sectionTitle: {
      id: 'stwlr.application:prerequisites.children.sectionTitle',
      defaultMessage: 'Börn',
      description: 'Children',
    },
    radioTitle: {
      id: 'stwlr.application:prerequisites.children.radioTitle',
      defaultMessage: 'Veldu barn fyrir umsóknina',
      description: 'Select child for the application',
    },
    startApplication: {
      id: 'stwlr.application:prerequisites.children.startApplication',
      defaultMessage: 'Hefja umsókn',
      description: 'Start application',
    },
  }),
}
