import type { NextRequest } from "next/server";

const IOS_USER_AGENT = /iPhone|iPad|iPod/;

/**
 * iOS asks for /apple-touch-icon.png when a page is added to the Home Screen.
 * Safari on the Mac also uses that icon for Favorites and suggestions, where
 * the logo on a white tile looks wrong next to the plain logo.svg favicon.
 * So only iOS devices get it; everyone else gets a 404 and keeps logo.svg.
 */
export async function GET(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") ?? "";

  if (!IOS_USER_AGENT.test(userAgent)) {
    return new Response(null, { status: 404, headers: { Vary: "User-Agent" } });
  }

  const icon = await fetch(new URL("/icons/apple-touch-icon.png", request.url));
  if (!icon.ok) return new Response(null, { status: 404 });

  return new Response(icon.body, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
      Vary: "User-Agent",
    },
  });
}
