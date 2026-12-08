export const THEME_ATTRIBUTE = 'data-island-theme'
export const THEME_STORAGE_KEY = 'island-ui-theme'

export type ThemeMode = 'light' | 'dark' | 'system'

export const themeNoFlashScript = `(function(){try{var m=localStorage.getItem('${THEME_STORAGE_KEY}')||'system';document.documentElement.setAttribute('${THEME_ATTRIBUTE}',m)}catch(e){document.documentElement.setAttribute('${THEME_ATTRIBUTE}','system')}})()`
