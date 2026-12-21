import { z } from 'zod';

/** Canonical lowercase UUID (RFC 9562), any version 1–8, RFC variant. */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A permanent identifier. */
export const uuidSchema = z
  .string()
  .regex(UUID_PATTERN, { error: 'Must be a lowercase canonical UUID such as 0b9e6a3c-1f2d-4c8e-9a7b-3d2e1f0a9b8c.' });

/** Longest accepted timestamp: room for nanoseconds and an offset with plenty to spare. */
export const TIMESTAMP_MAX_LENGTH = 64;

/** An RFC 3339 timestamp with `Z` or a numeric offset, e.g. 2026-12-19T18:00:00Z. */
export const timestampSchema = z.iso
  .datetime({
    offset: true,
    error: 'Must be an RFC 3339 timestamp with Z or an offset, e.g. 2026-12-19T18:00:00Z.',
  })
  .max(TIMESTAMP_MAX_LENGTH, { error: `Must be at most ${TIMESTAMP_MAX_LENGTH} characters.` });

/** BCP 47 language tag such as `en`, `fr-CA` or `zh-Hant`. */
export const languageTagSchema = z
  .string()
  .max(35, { error: 'Must be at most 35 characters.', abort: true })
  .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/, { error: 'Must be a BCP 47 language tag such as en or fr-CA.' });

/** SHA-256 digest as 64 lowercase hexadecimal characters. */
export const sha256Schema = z
  .string()
  .regex(/^[0-9a-f]{64}$/, { error: 'Must be a SHA-256 digest: 64 lowercase hexadecimal characters.' });

/** A positive whole number up to `maximum`. */
export function positiveInteger(maximum: number) {
  return z.int().min(1).max(maximum);
}
