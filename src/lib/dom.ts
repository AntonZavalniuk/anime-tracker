import { useSyncExternalStore } from "react";

/** True when a keyboard event comes from a field the user is typing into. */
export const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
};

const noopSubscribe = () => () => {};

/**
 * True on Apple platforms (for ⌘ vs Ctrl hints). Renders as non-Mac on the
 * server and updates after hydration, without a hydration mismatch.
 */
export const useIsMac = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent),
    () => false,
  );
