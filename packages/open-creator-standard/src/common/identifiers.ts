import { z } from 'zod';
import { IDENTIFIER_TYPES } from '../vocabularies.js';
import { hasGtinShape, isValidGtin } from './gtin.js';
import { partySchema } from './references.js';
import { findDuplicateIndexes, reportIssue } from './refinement.js';
import { singleLineText, TEXT_LIMITS } from './text.js';
import { NAME_URI_PATTERN } from './uri.js';

export const MAX_IDENTIFIERS = 50;

// eslint-disable-next-line no-control-regex -- rejecting control characters is the purpose of this pattern
const IDENTIFIER_VALUE_PATTERN = /^\S(?:[^\u0000-\u001F\u007F\u2028\u2029]*\S)?$/;

const identifierValueSchema = z
  .string()
  .max(TEXT_LIMITS.short, { error: `Must be at most ${TEXT_LIMITS.short} characters.`, abort: true })
  .regex(IDENTIFIER_VALUE_PATTERN, {
    error: 'Must be single-line text without leading or trailing whitespace or control characters.',
  });

interface IdentifierShape {
  readonly type: (typeof IDENTIFIER_TYPES)[number];
  readonly value: string;
  readonly label?: string | undefined;
}

function checkGtin(value: string, context: z.RefinementCtx): void {
  if (!hasGtinShape(value)) {
    reportIssue(context, { code: 'invalidFormat', message: 'A GTIN must have 8, 12, 13 or 14 digits.', path: ['value'] });
  } else if (!isValidGtin(value)) {
    reportIssue(context, { code: 'invalidFormat', message: 'The GTIN check digit is wrong; check the number for a typo.', path: ['value'] });
  }
}

function checkIdentifierRules(identifier: IdentifierShape, context: z.RefinementCtx): void {
  if (identifier.type === 'other' && identifier.label === undefined) {
    reportIssue(context, { code: 'required', message: 'A label is required when type is "other".', path: ['label'] });
  }
  if (identifier.type === 'uri' && !NAME_URI_PATTERN.test(identifier.value)) {
    reportIssue(context, { code: 'invalidFormat', message: 'A uri identifier must start with http://, https:// or urn:.', path: ['value'] });
  }
  if (identifier.type === 'gtin') {
    checkGtin(identifier.value, context);
  }
}

/** An identifier assigned by someone: a catalogue number, an inventory number, a SKU, a GTIN, a URI… */
export const identifierSchema = z
  .strictObject({
    type: z.enum(IDENTIFIER_TYPES),
    value: identifierValueSchema,
    label: singleLineText().optional(),
    assigner: partySchema.optional(),
  })
  .superRefine(checkIdentifierRules)
  .meta({ id: 'Identifier', description: 'An identifier with its type and, optionally, who assigned it.' });

/** A list of identifiers in which each type/value pair appears once. */
export const identifierListSchema = z
  .array(identifierSchema)
  .min(1)
  .max(MAX_IDENTIFIERS)
  .superRefine((identifiers, context) => {
    for (const index of findDuplicateIndexes(identifiers, (identifier) => `${identifier.type}\u0000${identifier.value}`)) {
      reportIssue(context, { code: 'duplicate', message: 'This type and value already appear in the list.', path: [index] });
    }
  });
