import { z } from 'zod';

/** Longest URL or path accepted anywhere in a record. */
export const URI_MAX_LENGTH = 2000;

// An https URL: scheme, an authority without whitespace or userinfo (`@`), then an optional path/query/fragment.
const HTTPS_URL_SOURCE = String.raw`https:\/\/[^\s\/?#@]+(?:[\/?#]\S*)?`;
// A relative path whose segments start with a letter, digit or underscore: no `.`/`..`, no hidden files,
// no leading slash, no backslash, no scheme, no percent-encoding.
const RELATIVE_PATH_SOURCE = String.raw`[A-Za-z0-9_][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)*`;
// A name that is never fetched: an http(s) URL or a URN.
const NAME_URI_SOURCE = String.raw`https?:\/\/[^\s\/?#@]+(?:[\/?#]\S*)?|urn:[A-Za-z0-9][A-Za-z0-9-]{0,31}:\S+`;

export const HTTPS_URL_PATTERN = new RegExp(`^${HTTPS_URL_SOURCE}$`);
export const ASSET_LOCATION_PATTERN = new RegExp(`^(?:${HTTPS_URL_SOURCE}|${RELATIVE_PATH_SOURCE})$`);
export const NAME_URI_PATTERN = new RegExp(`^(?:${NAME_URI_SOURCE})$`);

function boundedString(pattern: RegExp, message: string) {
  return z
    .string()
    .max(URI_MAX_LENGTH, { error: `Must be at most ${URI_MAX_LENGTH} characters.`, abort: true })
    .regex(pattern, { error: message });
}

/** A location that apps may fetch: https only, no credentials in the URL. */
export const httpsUrlSchema = boundedString(
  HTTPS_URL_PATTERN,
  'Must be an https:// URL without credentials. Other schemes (http, file, data, javascript) are not allowed.',
);

/** Where an image file lives: an https URL or a safe relative path inside the registry, e.g. assets/2026-0042/front.jpg. */
export const assetLocationSchema = boundedString(
  ASSET_LOCATION_PATTERN,
  'Must be an https:// URL or a relative path of letters, digits, ".", "_" and "-" (no "..", no leading "/" or ".", no backslashes).',
);

/** A URI used only as a name (identifier or license), never fetched: http, https or urn. */
export const nameUriSchema = boundedString(NAME_URI_PATTERN, 'Must be an http://, https:// or urn: URI.');
