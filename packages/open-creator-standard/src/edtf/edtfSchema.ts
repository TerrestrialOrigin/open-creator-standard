import { z } from 'zod';
import { reportIssue } from '../common/refinement.js';
import { EDTF_MAX_LENGTH, EDTF_PATTERN, parseEdtf } from './parseEdtf.js';

const EDTF_FORMAT_MESSAGE =
  'Must be an EDTF date such as 1985, 1985-04, 1985-04-12, 1985~ (circa), 1985? (uncertain), 198X (1980s) or an interval such as 2025-11/2026-01.';

/**
 * A historical date in the EDTF subset of the standard. The pattern catches structure (and appears in the JSON
 * Schema); the parser adds calendar validity and interval order, which JSON Schema cannot express.
 */
export const edtfSchema = z
  .string()
  .max(EDTF_MAX_LENGTH, { error: `Must be at most ${EDTF_MAX_LENGTH} characters.`, abort: true })
  .regex(EDTF_PATTERN, { error: EDTF_FORMAT_MESSAGE, abort: true })
  .superRefine((text, context) => {
    const parsed = parseEdtf(text);
    if (!parsed.ok) {
      reportIssue(context, { code: parsed.reason, message: parsed.message });
    }
  })
  .meta({ id: 'EdtfDate', description: 'A date in the Extended Date/Time Format subset of the standard.' });
