import { describe, expect, it } from 'vitest';
import { expectInvalid, expectIssue, expectOnlyIssue, expectValid, parseWithField, TEST_IDS } from '../testSupport/recordBuilders.js';
import type { ValidationResult } from '../validation/issueCodes.js';

const VALID_SHA256 = 'a'.repeat(32) + '0123456789abcdef'.repeat(2);

/** A distinct valid version-4 UUID per index, for lists longer than the fixed test ids. */
function imageIdFor(index: number): string {
  return `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function parseImages(images: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'images', images);
}

function parseOneImage(fields: Record<string, unknown>): ValidationResult<unknown> {
  return parseImages([{ id: TEST_IDS.image, uri: 'assets/2026-0042/front.jpg', ...fields }]);
}

describe('images', () => {
  it('accepts an image with only an id and a uri', () => {
    expectValid(parseOneImage({}));
  });

  it('accepts an image with every field', () => {
    expectValid(
      parseOneImage({
        role: 'front',
        isPrimary: true,
        mediaType: 'image/jpeg',
        sha256: VALID_SHA256,
        widthPx: 4000,
        heightPx: 3000,
        capturedAt: '2026-11-30T15:04:05-05:00',
        caption: 'Front view in daylight',
        altText: 'A harbor at dusk with three fishing boats',
        credit: 'Photo: Jane Smith',
        visibility: 'public',
      }),
    );
  });

  it('requires an id and a uri', () => {
    expectOnlyIssue(parseImages([{ uri: 'assets/front.jpg' }]), ['images', 0, 'id'], 'required');
    expectOnlyIssue(parseImages([{ id: TEST_IDS.image }]), ['images', 0, 'uri'], 'required');
  });

  it.each([
    'front',
    'back',
    'detail',
    'signature',
    'inscription',
    'framed',
    'sideView',
    'installation',
    'inSitu',
    'progress',
    'study',
    'hangingHardware',
    'other',
  ])('accepts the role %s', (role) => {
    expectValid(parseOneImage({ role }));
  });

  it('rejects an unknown role with invalidValue', () => {
    expectOnlyIssue(parseOneImage({ role: 'thumbnail' }), ['images', 0, 'role'], 'invalidValue');
  });

  it('rejects an unknown visibility with invalidValue', () => {
    expectOnlyIssue(parseOneImage({ visibility: 'unlisted' }), ['images', 0, 'visibility'], 'invalidValue');
  });

  it('rejects fields an image does not define with unknownField', () => {
    expectIssue(parseOneImage({ url: 'assets/front.jpg' }), ['images', 0, 'url'], 'unknownField');
  });

  it('uses the same image rules on a physical object', () => {
    const images = [{ id: TEST_IDS.image, uri: '../front.jpg' }];
    expectOnlyIssue(parseWithField('physicalObject', 'images', images), ['images', 0, 'uri'], 'invalidFormat');
  });
});

describe('primary images and image ids', () => {
  it('accepts one primary image among others', () => {
    expectValid(
      parseImages([
        { id: TEST_IDS.image, uri: 'assets/front.jpg', isPrimary: true },
        { id: TEST_IDS.secondImage, uri: 'assets/back.jpg', isPrimary: false },
      ]),
    );
  });

  it('rejects two primary images with duplicate at the second one', () => {
    const result = parseImages([
      { id: TEST_IDS.image, uri: 'assets/front.jpg', isPrimary: true },
      { id: TEST_IDS.secondImage, uri: 'assets/back.jpg', isPrimary: true },
    ]);
    expectOnlyIssue(result, ['images', 1, 'isPrimary'], 'duplicate');
  });

  it('reports every extra primary image', () => {
    const images = [0, 1, 2].map((index) => ({ id: imageIdFor(index), uri: 'assets/a.jpg', isPrimary: true }));
    const result = parseImages(images);
    expectIssue(result, ['images', 1, 'isPrimary'], 'duplicate');
    expectIssue(result, ['images', 2, 'isPrimary'], 'duplicate');
    expect(expectInvalid(result)).toHaveLength(2);
  });

  it('rejects a repeated image id with duplicate at the repeated id', () => {
    const result = parseImages([
      { id: TEST_IDS.image, uri: 'assets/front.jpg' },
      { id: TEST_IDS.image, uri: 'assets/back.jpg' },
    ]);
    expectOnlyIssue(result, ['images', 1, 'id'], 'duplicate');
  });
});

describe('image hashes, media types and sizes', () => {
  it('accepts a SHA-256 of 64 lowercase hexadecimal characters', () => {
    expectValid(parseOneImage({ sha256: VALID_SHA256 }));
  });

  it.each([
    ['63 characters', VALID_SHA256.slice(1)],
    ['65 characters', `${VALID_SHA256}0`],
    ['uppercase letters', VALID_SHA256.toUpperCase()],
    ['a non-hex letter', `g${VALID_SHA256.slice(1)}`],
  ])('rejects a hash of %s with invalidFormat', (_name, sha256) => {
    expectOnlyIssue(parseOneImage({ sha256 }), ['images', 0, 'sha256'], 'invalidFormat');
  });

  it.each(['image/jpeg', 'image/png', 'image/svg+xml', 'image/vnd.adobe.photoshop', 'image/heic'])('accepts the media type %s', (mediaType) => {
    expectValid(parseOneImage({ mediaType }));
  });

  it.each(['video/mp4', 'text/html', 'IMAGE/JPEG', 'image/', 'image/jpeg; charset=binary'])(
    'rejects the media type %j with invalidFormat',
    (mediaType) => {
      expectOnlyIssue(parseOneImage({ mediaType }), ['images', 0, 'mediaType'], 'invalidFormat');
    },
  );

  it('accepts pixel sizes from 1 to 1,000,000', () => {
    expectValid(parseOneImage({ widthPx: 1, heightPx: 1_000_000 }));
  });

  it.each([
    ['zero', 0, 'outOfRange'],
    ['above 1,000,000', 1_000_001, 'outOfRange'],
    ['a fraction', 1.5, 'invalidType'],
  ] as const)('rejects a width of %s with %s', (_name, widthPx, code) => {
    expectOnlyIssue(parseOneImage({ widthPx }), ['images', 0, 'widthPx'], code);
  });

  it('rejects an over-long caption with tooLong', () => {
    expectValid(parseOneImage({ caption: 'c'.repeat(1000) }));
    expectOnlyIssue(parseOneImage({ caption: 'c'.repeat(1001) }), ['images', 0, 'caption'], 'tooLong');
  });
});

describe('image list size', () => {
  it('rejects an empty list with tooShort', () => {
    expectOnlyIssue(parseImages([]), ['images'], 'tooShort');
  });

  it('accepts 100 images and rejects 101 with tooMany', () => {
    const images = Array.from({ length: 101 }, (_unused, index) => ({ id: imageIdFor(index), uri: `assets/${index}.jpg` }));
    expectValid(parseImages(images.slice(0, 100)));
    expectOnlyIssue(parseImages(images), ['images'], 'tooMany');
  });
});
