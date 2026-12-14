import { NextResponse } from "next/server";

const AUTH_COOKIE_NAMES = [
  "devpulse_auth",
  "devpulse_auth_user",
  "devpulse_session",
  "devpulse_role",
  "devpulse_user",
  "devpulse_logged_in_developer",
];

/**
 * POST /api/auth/logout
 * Clears any authentication/session cookies and disables response caching.
 */
export async function POST() {
  const response = NextResponse.json(
    { success: true, message: "Session cleared." },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );

  for (const name of AUTH_COOKIE_NAMES) {
    response.cookies.set({
      name,
      value: "",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
      sameSite: "lax",
    });
  }

  return response;
}
