/**
 * Navigates the browser to `url`, replacing the current history entry. It is a
 * function of its own because a test cannot replace `window.location.replace`,
 * and so mocks this module instead.
 */
export const replaceLocation = (url: string): void => {
  window.location.replace(url)
}
