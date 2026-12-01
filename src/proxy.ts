import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin/session";

/**
 * Proxy de sécurité Next.js 16 (ex-middleware, convention src/proxy.ts).
 * Toutes les routes sont protégées et redirigent vers /login si le
 * cookie "stagetrack_admin_session" est absent ou invalide.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = token ? await verifyAdminSessionToken(token) : null;

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("from", `${pathname}${search}`);
    }
    const response = NextResponse.redirect(loginUrl);
    // Purge du cookie invalide ou expiré
    response.cookies.set(ADMIN_SESSION_COOKIE, "", { maxAge: 0, path: "/" });
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Tout sauf les assets statiques Next et les fichiers publics
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
