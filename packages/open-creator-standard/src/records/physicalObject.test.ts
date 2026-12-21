import { describe, it } from 'vitest';
import {
  buildPhysicalObject,
  expectIssue,
  expectOnlyIssue,
  expectValid,
  parseWithField,
  TEST_IDS,
  withoutField,
} from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';
import { parsePhysicalObject } from '../validation/parseRecord.js';

function parseObjectWith(field: string, value: unknown): ValidationResult<unknown> {
  return parseWithField('physicalObject', field, value);
}

function parseEdition(edition: Record<string, unknown>): ValidationResult<unknown> {
  return parseObjectWith('edition', edition);
}

describe('physical object record', () => {
  it('accepts a minimal physical object with only the envelope and workRef', () => {
    expectValid(parsePhysicalObject(buildPhysicalObject()));
  });

  it('requires a workRef', () => {
    expectOnlyIssue(parsePhysicalObject(withoutField(buildPhysicalObject(), 'workRef')), ['workRef'], 'required');
  });

  it('rejects the top-level field commissionPercent with unknownField', () => {
    expectOnlyIssue(parseObjectWith('commissionPercent', 40), ['commissionPercent'], 'unknownField');
  });

  it('rejects an unknown field nested in a dimension set at that set', () => {
    const dimensions = { sets: [{ extent: 'overall', unit: 'in', height: 12, width: 16, color: 'white' }] };
    expectOnlyIssue(parseObjectWith('dimensions', dimensions), ['dimensions', 'sets', 0, 'color'], 'unknownField');
  });

  it('accepts the gallery intake minimum plus label fields', () => {
    expectValid(
      parsePhysicalObject(
        buildPhysicalObject({
          medium: 'Acrylic on canvas',
          dimensions: { sets: [{ extent: 'overall', unit: 'in', height: 12, width: 16 }] },
          images: [{ id: TEST_IDS.image, uri: 'assets/2026-0042/front.jpg', role: 'front', isPrimary: true, visibility: 'public' }],
        }),
      ),
    );
  });

  it('accepts a physical object with every field', () => {
    expectValid(
      parsePhysicalObject(
        buildPhysicalObject({
          originality: 'original',
          edition: { type: 'limited', size: 50, proofCount: 5, copyType: 'standard', copyNumber: 12, display: '12/50' },
          medium: 'Screenprint on paper',
          materials: ['ink', 'paper'],
          support: 'Somerset Velvet 300 gsm',
          techniques: ['screenprinting'],
          dimensions: { display: '50 × 70 cm', sets: [{ extent: 'sheet', unit: 'cm', height: 70, width: 50 }] },
          framing: { framed: true, description: 'Black oak frame', readyToHang: true },
          inscriptions: [{ type: 'signature', position: 'lower right', text: "J. Smith '26" }],
          condition: { grade: 'excellent', notes: 'No defects.', assessedOn: '2026-12-01', assessedBy: 'Jane Smith' },
          physicalState: 'intact',
          provenance: 'The artist.\nArt Domestique, 2026.',
          exhibitionHistory: 'Spring Fair, Portland, 2026.',
          literature: 'Coastlines catalogue, p. 12.',
          location: { name: 'Main gallery', subLocation: 'Rack B' },
          identifiers: [{ type: 'inventoryNumber', value: 'AD-2026-0042' }],
          images: [{ id: TEST_IDS.image, uri: 'assets/2026-0042/front.jpg' }],
        }),
      ),
    );
  });

  it.each(['original', 'reproduction'])('accepts the originality %s', (originality) => {
    expectValid(parseObjectWith('originality', originality));
  });

  it('rejects an unknown originality with invalidValue', () => {
    expectOnlyIssue(parseObjectWith('originality', 'copy'), ['originality'], 'invalidValue');
  });

  it.each(['intact', 'damaged', 'underRestoration', 'lost', 'stolen', 'destroyed'])('accepts the physical state %s', (physicalState) => {
    expectValid(parseObjectWith('physicalState', physicalState));
  });

  it('rejects an unknown physical state with invalidValue', () => {
    expectOnlyIssue(parseObjectWith('physicalState', 'missing'), ['physicalState'], 'invalidValue');
  });

  it('rejects a repeated material with duplicate', () => {
    expectOnlyIssue(parseObjectWith('materials', ['ink', 'paper', 'ink']), ['materials', 2], 'duplicate');
  });
});

describe('editions', () => {
  it('accepts a numbered print 12 of 50', () => {
    expectValid(parseEdition({ type: 'limited', size: 50, copyType: 'standard', copyNumber: 12 }));
  });

  it.each(['unique', 'limited', 'open'])('accepts the edition type %s alone', (type) => {
    expectValid(parseEdition({ type }));
  });

  it.each(['standard', 'artistProof', 'printersProof', 'trialProof', 'horsCommerce', 'bonATirer', 'other'])(
    'accepts the copy type %s',
    (copyType) => {
      expectValid(parseEdition({ type: 'limited', size: 10, copyType, copyNumber: 1 }));
    },
  );

  it('rejects standard copy number 6 in an edition of 5 with inconsistent at edition.copyNumber', () => {
    expectOnlyIssue(parseEdition({ type: 'limited', size: 5, copyType: 'standard', copyNumber: 6 }), ['edition', 'copyNumber'], 'inconsistent');
  });

  it('treats a copy without copyType as standard', () => {
    expectOnlyIssue(parseEdition({ type: 'limited', size: 5, copyNumber: 6 }), ['edition', 'copyNumber'], 'inconsistent');
  });

  it('accepts the last copy of an edition', () => {
    expectValid(parseEdition({ type: 'limited', size: 5, copyNumber: 5 }));
  });

  it('accepts an artist proof numbered above the edition size, because proofs are counted separately', () => {
    expectValid(parseEdition({ type: 'limited', size: 5, proofCount: 10, copyType: 'artistProof', copyNumber: 6 }));
  });

  it('accepts a copy number in an open edition without a size', () => {
    expectValid(parseEdition({ type: 'open', copyNumber: 250 }));
  });

  it('rejects a unique work with copyNumber 1 with inconsistent', () => {
    expectOnlyIssue(parseEdition({ type: 'unique', copyNumber: 1 }), ['edition', 'copyNumber'], 'inconsistent');
  });

  it.each(['size', 'proofCount'])('rejects a unique work with %s with inconsistent at that field', (field) => {
    expectOnlyIssue(parseEdition({ type: 'unique', [field]: 3 }), ['edition', field], 'inconsistent');
  });

  it('accepts a unique work with a display string', () => {
    expectValid(parseEdition({ type: 'unique', display: 'Unique' }));
  });

  it.each([
    ['size 0', { type: 'limited', size: 0 }, 'size', 'outOfRange'],
    ['size above 1,000,000', { type: 'limited', size: 1_000_001 }, 'size', 'outOfRange'],
    ['a fractional copy number', { type: 'limited', copyNumber: 1.5 }, 'copyNumber', 'invalidType'],
    ['an unknown type', { type: 'numbered' }, 'type', 'invalidValue'],
    ['an unknown copy type', { type: 'limited', copyType: 'proof' }, 'copyType', 'invalidValue'],
  ] as const)('rejects %s', (_name, edition, field, code) => {
    expectOnlyIssue(parseEdition(edition), ['edition', field], code);
  });

  it('reports a missing edition type as required', () => {
    expectOnlyIssue(parseEdition({ size: 50 }), ['edition', 'type'], 'required');
  });
});

describe('framing, inscriptions and condition', () => {
  it('requires framing.framed', () => {
    expectOnlyIssue(parseObjectWith('framing', { readyToHang: true }), ['framing', 'framed'], 'required');
  });

  it('rejects a non-boolean framed with invalidType', () => {
    expectOnlyIssue(parseObjectWith('framing', { framed: 'yes' }), ['framing', 'framed'], 'invalidType');
  });

  it('accepts a signature in the lower right', () => {
    expectValid(parseObjectWith('inscriptions', [{ type: 'signature', position: 'lower right', text: "J. Smith '26" }]));
  });

  it.each(['signature', 'date', 'title', 'dedication', 'monogram', 'stamp', 'label', 'mark', 'editionNumber', 'other'])(
    'accepts the inscription type %s',
    (type) => {
      expectValid(parseObjectWith('inscriptions', [{ type }]));
    },
  );

  it('rejects an unknown inscription type with invalidValue', () => {
    expectOnlyIssue(parseObjectWith('inscriptions', [{ type: 'autograph' }]), ['inscriptions', 0, 'type'], 'invalidValue');
  });

  it('reports a missing inscription type as required', () => {
    expectOnlyIssue(parseObjectWith('inscriptions', [{ position: 'verso' }]), ['inscriptions', 0, 'type'], 'required');
  });

  it('rejects an empty inscription list with tooShort and more than 50 with tooMany', () => {
    expectOnlyIssue(parseObjectWith('inscriptions', []), ['inscriptions'], 'tooShort');
    const inscriptions = Array.from({ length: 51 }, () => ({ type: 'mark' }));
    expectValid(parseObjectWith('inscriptions', inscriptions.slice(0, 50)));
    expectOnlyIssue(parseObjectWith('inscriptions', inscriptions), ['inscriptions'], 'tooMany');
  });

  it.each(['excellent', 'veryGood', 'good', 'fair', 'poor'])('accepts the condition grade %s', (grade) => {
    expectValid(parseObjectWith('condition', { grade }));
  });

  it('rejects an unknown condition grade with invalidValue', () => {
    expectOnlyIssue(parseObjectWith('condition', { grade: 'mint' }), ['condition', 'grade'], 'invalidValue');
  });

  it('rejects an empty condition with required at condition', () => {
    expectOnlyIssue(parseObjectWith('condition', {}), ['condition'], 'required');
  });

  it('accepts a condition with only an assessor', () => {
    expectValid(parseObjectWith('condition', { assessedBy: 'Conservator' }));
  });
});

describe('location', () => {
  it('accepts a location with a name and a sub-location', () => {
    expectValid(parseObjectWith('location', { name: 'Main gallery', subLocation: 'Rack B' }));
  });

  it('accepts a location with only a sub-location', () => {
    expectValid(parseObjectWith('location', { subLocation: 'Flat file 3' }));
  });

  it('rejects an empty location with required at location', () => {
    expectOnlyIssue(parseObjectWith('location', {}), ['location'], 'required');
  });

  it('rejects a street address in a location with unknownField', () => {
    expectIssue(parseObjectWith('location', { name: 'Storage', address: '1 Main St' }), ['location', 'address'], 'unknownField');
  });
});
