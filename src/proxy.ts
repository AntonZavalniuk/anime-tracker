import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decrypt } from "@/lib/session";
import {
  LIST_SEARCH_HEADER,
  NAVIGATION_LINKS,
  SESSION_COOKIE,
  SESSION_EXPIRED_PARAM,
} from "@/constants";

const PUBLIC_ROUTES: string[] = [
  NAVIGATION_LINKS.login,
  NAVIGATION_LINKS.register,
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await decrypt(token);
  const isAuthenticated = Boolean(session?.userId);

  if (!isPublicRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL(NAVIGATION_LINKS.login, request.url));
  }

  // The cookie is signed but the app rejected it (e.g. password changed on
  // another device): show the form instead of bouncing back to the app
  const isSessionExpired = request.nextUrl.searchParams.has(SESSION_EXPIRED_PARAM);

  if (isPublicRoute && isAuthenticated && !isSessionExpired) {
    return NextResponse.redirect(new URL(NAVIGATION_LINKS.home, request.url));
  }

  // Let the protected layout render the first page for the filters in the
  // URL. Always overwritten, so a client can't inject its own value.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LIST_SEARCH_HEADER, request.nextUrl.search);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)",
  ],
};
