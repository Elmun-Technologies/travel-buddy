// Installable web app (PWA) settings in one place.
// ICON_DIR is a TEMPORARY neutral icon set (blue square + plane, generated with Pillow) until the
// brandbook picks the logo: replace the files and point ICON_DIR at the new folder (docs/decisions.md).
export const ICON_DIR = "/brand/tmp";

export const PWA_ICONS = {
  any192: `${ICON_DIR}/icon-192.png`,
  any512: `${ICON_DIR}/icon-512.png`,
  maskable192: `${ICON_DIR}/maskable-192.png`,
  maskable512: `${ICON_DIR}/maskable-512.png`,
  apple: `${ICON_DIR}/apple-touch-icon.png`,
} as const;

// Design tokens (src/app/globals.css): page canvas --background, brand --blue.
export const PWA_BACKGROUND = "#ededed";
export const PWA_THEME = "#ededed";

/** The signed-in entry; signed-out people are sent to login from there. Locale is uz (default). */
export const PWA_START_URL = "/uz/home?utm_source=pwa";
export const PWA_SCOPE = "/";

/** Service worker URL (a route handler, so the cache name follows the build). */
export const SW_URL = "/sw.js";

/** Install hint shows at most once per this many days. */
export const INSTALL_HINT_DAYS = 7;
