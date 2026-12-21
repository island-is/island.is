import { Field, Int, ObjectType } from '@nestjs/graphql'

interface IOrganizationTheme {
  gradientStartColor?: string
  gradientEndColor?: string
  useGradientColor?: boolean
  backgroundColor?: string
  mobileBackgroundColor?: string
  darkText?: boolean
  fullWidth?: boolean
  textColor?: string
  imagePadding?: string
  imageIsFullHeight?: boolean
  imageObjectFit?: 'contain' | 'cover'
  imageObjectPosition?: 'left' | 'center' | 'right'
  imageIsBackground?: boolean
  titleSectionPaddingLeft?: number
}

@ObjectType()
export class OrganizationTheme {
  @Field()
  gradientStartColor!: string

  @Field()
  gradientEndColor!: string

  @Field(() => Boolean, { nullable: true })
  useGradientColor?: boolean

  @Field(() => String, { nullable: true })
  backgroundColor?: string

  @Field(() => String, { nullable: true })
  mobileBackgroundColor?: string

  @Field(() => Boolean, { nullable: true })
  fullWidth?: boolean

  @Field(() => String, { nullable: true })
  textColor?: string

  @Field(() => String, { nullable: true })
  imagePadding?: string

  @Field(() => Boolean, { nullable: true })
  imageIsFullHeight?: boolean

  @Field(() => String, { nullable: true })
  imageObjectFit?: string

  @Field(() => String, { nullable: true })
  imageObjectPosition?: string

  @Field(() => Boolean, { nullable: true })
  imageIsBackground?: boolean

  @Field(() => Int, { nullable: true })
  titleSectionPaddingLeft?: number
}

export const mapOrganizationTheme = (
  theme: IOrganizationTheme,
): OrganizationTheme => {
  let textColor = theme.darkText === false ? 'white' : 'dark400'

  if (theme.textColor) {
    textColor = theme.textColor
  }

  return {
    gradientStartColor: theme.gradientStartColor ?? '',
    gradientEndColor: theme.gradientEndColor ?? '',
    useGradientColor: !theme.useGradientColor ? false : true,
    backgroundColor: theme.backgroundColor ?? '',
    mobileBackgroundColor: theme.mobileBackgroundColor ?? '',
    fullWidth: !theme.fullWidth ? false : true,
    textColor,
    imagePadding: theme.imagePadding || '0px',
    imageIsFullHeight: theme.imageIsFullHeight ?? true,
    imageObjectFit: theme.imageObjectFit ?? 'contain',
    imageObjectPosition: theme.imageObjectPosition ?? 'right',
    imageIsBackground: theme.imageIsBackground ?? false,
    titleSectionPaddingLeft: theme.titleSectionPaddingLeft,
  }
}
