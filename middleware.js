import { rewrite } from "@vercel/edge";

// Vercel's declarative `has: host` rewrite condition is a Pro-plan
// feature and silently no-ops on Hobby, so host routing happens here.
// Edge Middleware runs on every plan and isn't counted against the
// 12-serverless-function cap.
//
// on.aboustate.tech is a client-routed SPA (on-app.html): every page
// path (/, /explore, /@handle, ...) rewrites to it, or for now to the
// coming-soon poster (see onPage below). Built assets, API routes and real
// files pass through untouched.
const STATIC_FILE = /\.(?:js|mjs|css|map|json|webmanifest|txt|xml|html|ico|png|jpe?g|gif|webp|avif|svg|woff2?|ttf|otf|mp4|webm|mp3|wav|pdf)$/i;

export default function middleware(request) {
  const host = request.headers.get("host") || "";
  const url = new URL(request.url);
  const path = url.pathname;

  if (host === "on.aboustate.tech") {
    // Usernames can contain dots (/yusuf.tarek), so only real file types
    // count as files.
    const isFile = STATIC_FILE.test(path);
    if (!isFile && !path.startsWith("/api/") && !path.startsWith("/assets/")) {
      return onPage(request, url);
    }
    return;
  }
  if (host === "portfolio.aboustate.tech" && path === "/") {
    return rewrite(new URL("/portfolio.html", request.url));
  }
}

// For now every page on on.aboustate.tech shows the coming-soon poster
// (public/on-soon/). The app is still deployed and works for anyone who
// turns on preview: on.aboustate.tech/?preview shows the app in that browser
// from then on (a cookie), /?preview=off goes back to the poster. This is not
// a lock, the data stays protected by Supabase RLS as before.
// To launch, make onPage return the app for everyone.
const PREVIEW = "on_preview";

function onPage(request, url) {
  const app = new URL("/on-app.html", request.url);
  const soon = new URL("/on-soon/index.html", request.url);
  const preview = url.searchParams.get("preview");
  if (preview === "off") {
    return rewrite(soon, { headers: { "set-cookie": `${PREVIEW}=; Path=/; Max-Age=0; Secure; SameSite=Lax` } });
  }
  if (preview !== null) {
    return rewrite(app, { headers: { "set-cookie": `${PREVIEW}=1; Path=/; Max-Age=31536000; Secure; SameSite=Lax` } });
  }
  const cookies = request.headers.get("cookie") || "";
  return rewrite(new RegExp(`(?:^|;\\s*)${PREVIEW}=1(?:;|$)`).test(cookies) ? app : soon);
}

export const config = {
  matcher: ["/", "/((?!api/|assets/).*)"],
};
