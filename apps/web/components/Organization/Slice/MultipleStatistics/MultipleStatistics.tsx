import React from 'react'

import {
  Box,
  Button,
  GridColumn,
  GridContainer,
  GridRow,
  Link,
  Text,
} from '@island.is/island-ui/core'
import { BorderAbove } from '@island.is/web/components'
import { MultipleStatistics as MultipleStatisticsSchema } from '@island.is/web/graphql/schema'

interface SliceProps {
  slice: MultipleStatisticsSchema
}

const SeeMoreLink = ({ link }: { link: MultipleStatisticsSchema['link'] }) =>
  link ? (
    <Link href={link.url}>
      <Button
        icon="arrowForward"
        iconType="filled"
        type="button"
        variant="text"
        size="small"
      >
        {link.text}
      </Button>
    </Link>
  ) : null

// Each statistic in a light blue box with the label above the value,
// three per row, and the link next to the title
const BoxView = ({ slice }: SliceProps) => (
  <section
    id={slice.id}
    aria-labelledby={slice.title ? 'sliceTitle-' + slice.id : undefined}
  >
    {slice.hasBorderAbove && <BorderAbove />}
    <Box
      display="flex"
      flexWrap="wrap"
      justifyContent="spaceBetween"
      alignItems="flexEnd"
      columnGap={2}
      rowGap={1}
      marginBottom={3}
    >
      {!!slice.title && (
        <Text variant="h2" as="h2" id={'sliceTitle-' + slice.id}>
          {slice.title}
        </Text>
      )}
      <SeeMoreLink link={slice.link} />
    </Box>
    {slice.statistics.map((statistics, index) => (
      <Box key={`statistics-${index}`}>
        {!!statistics.title && (
          <Text as="h3" variant="h3" marginBottom={3}>
            {statistics.title}
          </Text>
        )}
        <GridRow>
          {statistics.statistics.map((s, sIndex) => (
            <GridColumn
              key={`stat-${index}-${sIndex}`}
              span={['1/1', '1/2', '1/2', '1/3']}
              paddingBottom={3}
            >
              <Box
                background="blue100"
                borderRadius="large"
                padding={3}
                height="full"
              >
                <Text variant="small" fontWeight="semiBold" marginBottom={1}>
                  {s.label}
                </Text>
                <Text as="p" variant="h1" color="blue400">
                  {s.value}
                </Text>
              </Box>
            </GridColumn>
          ))}
        </GridRow>
      </Box>
    ))}
  </section>
)

export const MultipleStatistics: React.FC<
  React.PropsWithChildren<SliceProps>
> = ({ slice }) => {
  if (slice.displayVariant === 'Box') return <BoxView slice={slice} />

  return (
    <section
      key={slice.id}
      id={slice.id}
      aria-labelledby={slice.title ? 'sliceTitle-' + slice.id : undefined}
    >
      {slice.hasBorderAbove && <BorderAbove />}
      <Box>
        {!!slice.title && (
          <Text
            variant="h2"
            as="h2"
            marginBottom={4}
            id={'sliceTitle-' + slice.id}
          >
            {slice.title}
          </Text>
        )}
        {slice.statistics.map((statistics, index) => (
          <Box key={`statistics-${index}`}>
            <Text as="h3" variant="h3" marginBottom={4}>
              {statistics.title}
            </Text>
            <GridContainer>
              <GridRow marginBottom={4}>
                {statistics.statistics.map((s, sIndex) => (
                  <GridColumn
                    key={`stat-${index}-${sIndex}`}
                    span={['1/2', '1/2', '1/2', '1/3', '1/5']}
                    paddingBottom={4}
                  >
                    <Text variant="h1" color="blue400">
                      {s.value}
                    </Text>
                    <Text variant="h5">{s.label}</Text>
                  </GridColumn>
                ))}
              </GridRow>
            </GridContainer>
          </Box>
        ))}
        {slice.link && (
          <Box display="flex" justifyContent="flexEnd">
            <Link href={slice.link.url}>
              <Button
                icon="arrowForward"
                iconType="filled"
                type="button"
                variant="text"
              >
                {slice.link.text}
              </Button>
            </Link>
          </Box>
        )}
      </Box>
    </section>
  )
}
