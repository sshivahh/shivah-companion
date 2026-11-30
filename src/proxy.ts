import { NextResponse, type NextRequest } from "next/server";

// Fast path only: no session cookie → go to the login page.
// The cookie itself is verified on the server for every page and action.
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/login") return NextResponse.next();
  if (!request.cookies.get("sc_session")?.value) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Public files the installed app needs before sign-in: icons, manifest, service worker, offline page.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|icons/|apple-icon|manifest.webmanifest|sw.js|offline.html).*)"],
};
