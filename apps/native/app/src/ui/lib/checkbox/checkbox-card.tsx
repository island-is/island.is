import React from 'react'
import { Image, StyleProp, ViewStyle } from 'react-native'
import styled, { useTheme } from 'styled-components/native'

import checkedIcon from '../../assets/icons/checkbox-checked.png'
import uncheckedIcon from '../../assets/icons/checkbox-unchecked.png'
import { token } from '../../utils'

// Same look as the other filled cards (MoreCard `filled`, ExpandableCard):
// brandMinimal background, large radius, app pressed colour as underlay.
const Card = styled.TouchableHighlight`
  border-radius: ${({ theme }) => theme.border.radius.large};
  background-color: ${token((t) => t.background.brandMinimal)};
`

const Row = styled.View`
  flex-direction: row;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]}px;
  padding: ${({ theme }) => theme.spacing[2]}px;
`

// flex: 1 lets the content shrink and wrap instead of running past the card.
const Content = styled.View`
  flex: 1;
`

interface CheckboxCardProps {
  checked: boolean
  onPress: () => void
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/**
 * A card that works as a single checkbox: the whole card is the touch target
 * and the check icon follows `checked`. Put whatever you like in `children`.
 */
export const CheckboxCard = ({
  checked,
  onPress,
  children,
  style,
  testID,
}: CheckboxCardProps) => {
  const theme = useTheme()

  return (
    <Card
      underlayColor={theme.tokens.app.background.pressed}
      activeOpacity={1}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={style}
      testID={testID}
    >
      <Row>
        <Image
          source={checked ? checkedIcon : uncheckedIcon}
          // The card itself carries the checkbox role and state.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <Content>{children}</Content>
      </Row>
    </Card>
  )
}
