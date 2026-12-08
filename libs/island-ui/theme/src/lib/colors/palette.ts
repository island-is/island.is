import { color } from './primitivesMapper'

const {
  primary: { blue, dark, red },
  secondary: { blueberry, purple, rose },
  accent: { mint, yellow },
} = color

const rawPrimitivesLight = {
  blue600: blue[600] ?? '#0044b3',
  blue400: blue[400] ?? '#0061ff',
  blue300: blue[300] ?? '#99c0ff',
  blue200: blue[200] ?? '#ccdfff',
  blue100: blue[100] ?? '#ccdfff',

  dark400: dark[400] ?? '#00003c',
  dark350: dark[350] ?? '#33335a',
  dark300: dark[300] ?? '#9999b1',
  dark200: dark[200] ?? '#ccccd8',
  dark100: dark[100] ?? '#f2f2f5',

  red600: red[600] ?? '#b30038',
  red400: red[400] ?? '#ff0050',
  red300: red[300] ?? '#ff99b9',
  red200: red[200] ?? '#ffccdc',
  red100: red[100] ?? '#fff2f6',

  white: '#ffffff',
  black: '#000000',
  overlay: '#f2f7ff',

  blueberry600: blueberry[600] ?? '#24268e',
  blueberry400: blueberry[400] ?? '#4649d0',
  blueberry300: blueberry[300] ?? '#b5b6ec',
  blueberry200: blueberry[200] ?? '#dadbf6',
  blueberry100: blueberry[100] ?? '#f6f6fd',

  purple600: purple[600] ?? '#421c63',
  purple400: purple[400] ?? '#6a2ea0',
  purple300: purple[300] ?? '#c3abd9',
  purple200: purple[200] ?? '#e1d5ec',
  purple100: purple[100] ?? '#f8f5fa',

  roseTinted600: rose[600] ?? '#4d003a',
  roseTinted400: rose[400] ?? '#9a0074',
  roseTinted300: rose[300] ?? '#d799c7',
  roseTinted200: rose[200] ?? '#ebcce3',
  roseTinted100: rose[100] ?? '#faf2f8',

  mint800: mint[800] ?? '#005B52',
  mint600: mint[600] ?? '#00b39e',
  mint400: mint[400] ?? '#00e4ca',
  mint300: mint[300] ?? '#99f4ea',
  mint200: mint[200] ?? '#ccfaf4',
  mint100: mint[100] ?? '#f2fefc',

  yellow600: yellow[600] ?? '#e6cf00',
  yellow400: yellow[400] ?? '#fff066',
  yellow300: yellow[300] ?? '#fff9c2',
  yellow200: yellow[200] ?? '#fffce0',
  yellow100: yellow[100] ?? '#fffef7',
}

export const primitivesLight: Record<keyof typeof rawPrimitivesLight, string> =
  rawPrimitivesLight

export type Primitives = typeof primitivesLight

export const primitivesDark: Primitives = {
  blue600: '#a8c9ff',
  blue400: '#5b9bff',
  blue300: '#2f4a80',
  blue200: '#1d2b4d',
  blue100: '#11192e',

  dark400: '#ededf2',
  dark350: '#b8b8cc',
  dark300: '#8f8fa6',
  dark200: '#2e2e42',
  dark100: '#1a1a26',

  red600: '#ff8fae',
  red400: '#ff4d7d',
  red300: '#8f3350',
  red200: '#4d1f30',
  red100: '#2b1520',

  white: '#0f0f1a',
  black: '#ffffff',
  overlay: '#0d1220',

  blueberry600: '#b5b6ec',
  blueberry400: '#8183e0',
  blueberry300: '#5558a8',
  blueberry200: '#242647',
  blueberry100: '#15162b',

  purple600: '#c9a8e8',
  purple400: '#a878d6',
  purple300: '#6b4d8a',
  purple200: '#332343',
  purple100: '#1c1526',

  roseTinted600: '#f0a3d6',
  roseTinted400: '#e05cb8',
  roseTinted300: '#8a4a75',
  roseTinted200: '#4d1c3d',
  roseTinted100: '#2b1022',

  mint800: '#7af5e6',
  mint600: '#33f0db',
  mint400: '#00e4ca',
  mint300: '#2e7a6e',
  mint200: '#16403a',
  mint100: '#0d2422',

  yellow600: '#e6cf00',
  yellow400: '#fff066',
  yellow300: '#8a7d2e',
  yellow200: '#403a16',
  yellow100: '#2b2710',
}

export const makeSemanticTokens = (p: Primitives) => ({
  backgroundBrand: p.blue400,
  backgroundBrandLighter: p.blue200,
  backgroundBrandMinimal: p.blue100,
  backgroundBrandSecondary: p.purple400,
  backgroundBrandSecondaryLighter: p.purple200,
  backgroundBrandSecondaryMinimal: p.purple100,
  backgroundInvert: p.white,

  borderInvert: p.white,
  borderPrimary: p.blue200,
  borderPrimaryContrast: p.blue400,
  borderSecondaryActive: p.purple400,
  borderSecondaryInactive: p.purple200,

  feedbackErrorBackground: p.red100,
  feedbackErrorBorder: p.red200,
  feedbackErrorBorderContrast: p.red600,
  feedbackErrorForeground: p.red400,
  feedbackErrorForegroundContrast: p.red600,

  feedbackInfoBackgroundMinimal: p.blue100,
  feedbackInfoBorder: p.blue200,
  feedbackInfoForeground: p.blue400,
  feedbackInfoForegroundContrast: p.blue600,

  feedbackSuccessBackground: p.mint100,
  feedbackSuccessBorder: p.mint200,
  feedbackSuccessForeground: p.mint400,

  feedbackTagsBlueAccent: p.blue400,
  feedbackTagsBlueBackground: p.blue100,
  feedbackTagsBlueBorder: p.blue200,

  feedbackTagsBlueberryAccent: p.blueberry400,
  feedbackTagsBlueberryBackground: p.blueberry100,
  feedbackTagsBlueberryBorder: p.blueberry200,

  feedbackTagsDarkBlueAccent: p.blue600,
  feedbackTagsDarkBlueBackground: p.blue200,
  feedbackTagsDarkBlueBorder: p.blue200,

  feedbackTagsMintAccent: p.mint800,
  feedbackTagsMintBackground: p.mint200,
  feedbackTagsMintBorder: p.mint200,

  feedbackTagsPurpleAccent: p.purple400,
  feedbackTagsPurpleBackground: p.purple100,
  feedbackTagsPurpleBorder: p.purple200,

  feedbackTagsRedAccent: p.red600,
  feedbackTagsRedBackground: p.red100,
  feedbackTagsRedBorder: p.red200,

  feedbackTagsRoseAccent: p.roseTinted400,
  feedbackTagsRoseBackground: p.roseTinted100,
  feedbackTagsRoseAccentBorder: p.roseTinted200,

  feedbackTagsYellowAccent: p.dark400,
  feedbackTagsYellowBackground: p.yellow300,
  feedbackTagsYellowBorder: p.yellow600,
  feedbackTagsYellowHover: p.yellow400,

  feedbackWarningBackground: p.yellow200,
  feedbackWarningBorder: p.yellow400,
  feedbackWarningForeground: p.yellow600,

  foregroundBrand: p.blue400,
  foregroundBrandContrast: p.blue600,
  foregroundBrandSecondary: p.purple400,
  foregroundBrandSecondaryContrast: p.purple600,
  foregroundInvert: p.white,
  foregroundModal: p.dark400,
  foregroundPrimary: p.dark400,
  foregroundPrimaryMinimal: p.dark300,

  interactiveBackgroundBrandSecondaryActive: p.purple200,
  interactiveBackgroundBrandSecondaryMinimal: p.purple100,
  interactiveBackgroundDestructive: p.red600,
  interactiveBackgroundDestructiveActive: p.roseTinted400,
  interactiveBackgroundDestructiveDisabled: p.red300,
  interactiveBackgroundFocus: p.mint400,
  interactiveBackgroundInvert: p.white,
  interactiveBackgroundNeutral: p.dark300,
  interactiveBackgroundNeutralActive: p.dark350,
  interactiveBackgroundPrimary: p.blue400,
  interactiveBackgroundPrimaryActive: p.blueberry400,
  interactiveBackgroundPrimaryDisabled: p.blue300,
  interactiveBackgroundPrimaryMinimal: p.blue100,
  interactiveBackgroundPrimaryMinimalActive: p.blue200,
  interactiveBackgroundTooltip: p.dark400,

  interactiveBorderActive: p.dark400,
  interactiveBorderDisabled: p.blue300,
  interactiveBorderPrimary: p.blue400,
  interactiveBorderPrimaryMinimal: p.blue200,
  interactiveBorderSecondary: p.purple400,
  interactiveBorderSecondaryMinimal: p.purple200,
  interactiveBorderDestructiveActive: p.roseTinted400,
  interactiveBorderDestructiveDefault: p.red600,
  interactiveBorderDestructiveDisabled: p.red300,
  interactiveBorderFocus: p.mint400,
  interactiveBorderInvert: p.white,
  interactiveBorderInvertActive: p.blueberry100,

  interactiveForegroundBrandSecondary: p.purple400,
  interactiveForegroundBrandSecondaryContrast: p.purple600,
  interactiveForegroundDefault: p.dark400,
  interactiveForegroundDestructive: p.red600,
  interactiveForegroundDestructiveActive: p.roseTinted400,
  interactiveForegroundDestructiveDisabled: p.red300,
  interactiveForegroundDisabled: p.dark300,
  interactiveForegroundInvert: p.white,
  interactiveForegroundInvertActive: p.blueberry100,
  interactiveForegroundPrimary: p.blue400,
  interactiveForegroundPrimaryActive: p.blueberry400,
  interactiveForegroundPrimaryContrast: p.blue600,
  interactiveForegroundPrimaryDisabled: p.blue300,
  interactiveForegroundRed: p.red400,
  interactiveForegroundRedMinimalActive: p.red200,

  overlayDefault: p.overlay,
})

export const lightPalette = {
  ...primitivesLight,
  ...makeSemanticTokens(primitivesLight),
}

export const darkPalette: typeof lightPalette = {
  ...primitivesDark,
  ...makeSemanticTokens(primitivesDark),
}
