/**
 * Autofocus only where there is a hardware keyboard. On touch devices it
 * pops the on-screen keyboard open over half the form as soon as a dialog
 * appears. Call it only on the client (e.g. while rendering an opened dialog).
 */
export const shouldAutoFocus = (): boolean =>
  typeof window !== "undefined" &&
  !window.matchMedia("(pointer: coarse)").matches;
