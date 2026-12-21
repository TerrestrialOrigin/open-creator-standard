import type { OcsRecord } from '../records/recordSchemas.js';
import type { ValidationResult } from './issueCodes.js';
import { parseRecord } from './parseRecord.js';

/** Default size limit for one record as JSON text: 1 MiB. */
export const DEFAULT_MAX_RECORD_BYTES = 1024 * 1024;

export interface ParseRecordJsonOptions {
  /** Largest accepted UTF-8 size of the text, in bytes. A positive whole number; default 1 MiB. */
  readonly maxBytes?: number;
}

/**
 * True when the text's UTF-8 encoding exceeds `maxBytes`. Each UTF-16 unit takes 1 to 3 UTF-8 bytes,
 * so most texts are decided without encoding them.
 */
function exceedsByteLimit(text: string, maxBytes: number): boolean {
  if (text.length > maxBytes) {
    return true;
  }
  if (text.length * 3 <= maxBytes) {
    return false;
  }
  return new TextEncoder().encode(text).length > maxBytes;
}

function resolveMaxBytes(options: ParseRecordJsonOptions): number {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_RECORD_BYTES;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError('parseRecordJson: maxBytes must be a positive whole number.');
  }
  return maxBytes;
}

function parseJsonText(text: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  try {
    const value: unknown = JSON.parse(text);
    return { ok: true, value };
  } catch {
    // The parser's own message quotes the input, so it is replaced by a fixed message below.
    return { ok: false };
  }
}

/**
 * Parses JSON text and validates it as a record. Text over `maxBytes` is refused before parsing.
 * Never throws for bad text; throws a RangeError only when `maxBytes` itself is not a positive whole number.
 */
export function parseRecordJson(text: unknown, options: ParseRecordJsonOptions = {}): ValidationResult<OcsRecord> {
  const maxBytes = resolveMaxBytes(options);
  if (typeof text !== 'string') {
    return { ok: false, issues: [{ path: [], code: 'invalidType', message: 'The input must be JSON text (a string).' }] };
  }
  if (exceedsByteLimit(text, maxBytes)) {
    return { ok: false, issues: [{ path: [], code: 'tooLarge', message: `The text is larger than the limit of ${maxBytes} bytes.` }] };
  }
  const parsed = parseJsonText(text);
  if (!parsed.ok) {
    return { ok: false, issues: [{ path: [], code: 'invalidJson', message: 'The text is not valid JSON.' }] };
  }
  return parseRecord(parsed.value);
}
