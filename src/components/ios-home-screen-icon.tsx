"use client";

import { useEffect } from "react";

const ICON_HREF = "/icons/apple-touch-icon.png";

/** iPhone, iPod and iPad (iPadOS reports itself as a Mac but has touch). */
const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * Adds <link rel="apple-touch-icon"> on iOS only. A static tag makes Safari on
 * the Mac use the icon for Favorites and suggestions (a white tile next to
 * the plain logo.svg favicon), and without one iOS draws a letter tile when
 * the site is added to the Home Screen. Safari reads the link from the live
 * document when "Add to Home Screen" is tapped.
 */
export const IosHomeScreenIcon = () => {
  useEffect(() => {
    if (!isIOS()) return;

    const link = document.createElement("link");
    link.rel = "apple-touch-icon";
    link.href = ICON_HREF;
    document.head.appendChild(link);

    return () => link.remove();
  }, []);

  return null;
};
