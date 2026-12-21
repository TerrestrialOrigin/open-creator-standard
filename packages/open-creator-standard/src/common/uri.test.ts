import { describe, expect, it } from 'vitest';
import { expectOnlyIssue, expectValid, parseWithField, TEST_IDS } from '../testSupport/recordBuilders.js';
import type { IssuePathElement, ValidationResult } from '../validation/issueCodes.js';
import { assetLocationSchema, httpsUrlSchema, nameUriSchema } from './uri.js';

function parseImageUri(uri: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'images', [{ id: TEST_IDS.image, uri }]);
}

function parseWebsiteUrl(url: unknown): ValidationResult<unknown> {
  return parseWithField('creator', 'websiteUrl', url);
}

function parseLicenseUri(uri: unknown): ValidationResult<unknown> {
  return parseWithField('creativeWork', 'rights', { license: { uri } });
}

const IMAGE_URI_PATH = ['images', 0, 'uri'];

/** A table row: a description and the candidate string. */
type NamedCandidate = readonly [name: string, candidate: string];

/** Schemes that must never be fetched. */
const UNSAFE_SCHEME_URLS: readonly NamedCandidate[] = [
  ['http:', 'http://example.org/a.jpg'],
  ['file:', 'file:///tmp/a.jpg'],
  ['javascript:', 'javascript:alert(1)'],
  ['data:', 'data:image/png;base64,iVBORw0KGgo='],
  ['ftp:', 'ftp://example.org/a.jpg'],
  ['protocol-relative', '//example.org/a.jpg'],
];

describe('fetchable https URLs', () => {
  it.each([
    'https://example.org',
    'https://example.org/',
    'https://janesmith.art',
    'https://example.org:8443/works/42?size=large#top',
    'https://www.etsy.com/listing/123456/harbor-at-dusk',
    'https://example.org/path/with@sign',
  ])('accepts %s', (url) => {
    expect(httpsUrlSchema.safeParse(url).success).toBe(true);
  });

  it.each<NamedCandidate>([
    ...UNSAFE_SCHEME_URLS,
    ['credentials', 'https://user:secret@example.org/'],
    ['a user name', 'https://user@example.org/'],
    ['a host hidden behind userinfo', 'https://example.org@evil.example/'],
    ['no host', 'https://'],
    ['whitespace in the host', 'https://exa mple.org/'],
    ['whitespace in the path', 'https://example.org/a b.jpg'],
    ['a relative path', 'assets/a.jpg'],
    ['an empty string', ''],
  ])('rejects a URL with %s', (_name, url) => {
    expect(httpsUrlSchema.safeParse(url).success).toBe(false);
  });

  it('rejects an http websiteUrl with invalidFormat at websiteUrl', () => {
    expectOnlyIssue(parseWebsiteUrl('http://janesmith.art'), ['websiteUrl'], 'invalidFormat');
  });

  it('accepts a 2,000-character URL and rejects 2,001 characters with tooLong only', () => {
    const prefix = 'https://example.org/';
    expectValid(parseWebsiteUrl(`${prefix}${'a'.repeat(2000 - prefix.length)}`));
    expectOnlyIssue(parseWebsiteUrl(`${prefix}${'a'.repeat(2001 - prefix.length)}`), ['websiteUrl'], 'tooLong');
  });

  it.each<{ readonly field: string; readonly path: readonly IssuePathElement[]; readonly parseWith: (url: string) => ValidationResult<unknown> }>([
    { field: 'creator websiteUrl', path: ['websiteUrl'], parseWith: (url) => parseWebsiteUrl(url) },
    {
      field: 'creator link url',
      path: ['links', 0, 'url'],
      parseWith: (url) => parseWithField('creator', 'links', [{ url, label: 'Portfolio' }]),
    },
    {
      field: 'listing purchase link url',
      path: ['purchaseLinks', 0, 'url'],
      parseWith: (url) => parseWithField('listing', 'purchaseLinks', [{ platform: 'Etsy', url }]),
    },
    {
      field: 'registry location url',
      path: ['locations', 0, 'url'],
      parseWith: (url) => parseWithField('registry', 'locations', [{ url, role: 'canonical' }]),
    },
    {
      field: 'record reference url',
      path: ['workRef', 'url'],
      parseWith: (url) => parseWithField('physicalObject', 'workRef', { id: TEST_IDS.creativeWork, url }),
    },
    { field: 'image uri', path: IMAGE_URI_PATH, parseWith: (url) => parseImageUri(url) },
  ])('the $field accepts https and rejects http with invalidFormat', ({ path, parseWith }) => {
    expectValid(parseWith('https://example.org/item/1'));
    expectOnlyIssue(parseWith('http://example.org/item/1'), path, 'invalidFormat');
  });
});

describe('image asset locations', () => {
  it('accepts the relative asset path assets/2026-0042/front.jpg', () => {
    expectValid(parseImageUri('assets/2026-0042/front.jpg'));
  });

  it.each([
    'front.jpg',
    '_thumbs/front.jpg',
    'assets/2026-0042/front.view.jpg',
    'a..b.jpg',
    'https://images.example.org/front.jpg',
  ])('accepts %s', (location) => {
    expect(assetLocationSchema.safeParse(location).success).toBe(true);
  });

  it.each(['../../.ssh/id_ed25519', '/etc/passwd', 'C:\\photos\\a.jpg'])(
    'rejects the path traversal %s with invalidFormat at the image uri',
    (location) => {
      expectOnlyIssue(parseImageUri(location), IMAGE_URI_PATH, 'invalidFormat');
    },
  );

  it.each(['http://example.org/a.jpg', 'file:///tmp/a.jpg'])('rejects the insecure or local location %s with invalidFormat', (location) => {
    expectOnlyIssue(parseImageUri(location), IMAGE_URI_PATH, 'invalidFormat');
  });

  it.each<NamedCandidate>([
    ['a parent segment', '../a.jpg'],
    ['a parent segment inside the path', 'assets/../a.jpg'],
    ['a current-directory segment', './a.jpg'],
    ['a current-directory segment inside the path', 'assets/./a.jpg'],
    ['an absolute path', '/abs'],
    ['a hidden file', '.hidden'],
    ['a hidden directory', 'assets/.hidden/a.jpg'],
    ['an empty segment', 'assets//a.jpg'],
    ['a trailing slash', 'assets/'],
    ['a Windows drive path', 'C:\\photos\\a.jpg'],
    ['a drive letter with forward slashes', 'C:/photos/a.jpg'],
    ['a backslash separator', 'assets\\a.jpg'],
    ['percent-encoding', 'assets%2F..%2Fa.jpg'],
    ['a space', 'assets/my photo.jpg'],
    ['an empty string', ''],
    ...UNSAFE_SCHEME_URLS,
  ])('rejects a location with %s', (_name, location) => {
    expect(assetLocationSchema.safeParse(location).success).toBe(false);
  });
});

describe('name URIs (never fetched)', () => {
  it.each([
    'http://rightsstatements.org/vocab/InC/1.0/',
    'https://creativecommons.org/licenses/by/4.0/',
    'urn:isbn:9780000000002',
    `urn:uuid:${TEST_IDS.creator}`,
  ])('accepts %s', (uri) => {
    expect(nameUriSchema.safeParse(uri).success).toBe(true);
  });

  it.each([
    ['ftp:', 'ftp://example.org/license'],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/plain,hello'],
    ['mailto:', 'mailto:rights@example.org'],
    ['an empty URN', 'urn:'],
    ['a URN without a specific part', 'urn:isbn'],
    ['a URN namespace starting with a hyphen', 'urn:-bad:x'],
    ['a URN namespace longer than 32 characters', `urn:${'a'.repeat(33)}:x`],
    ['userinfo', 'http://user@example.org/license'],
    ['a bare word', 'CC-BY-4.0'],
  ])('rejects %s', (_name, uri) => {
    expect(nameUriSchema.safeParse(uri).success).toBe(false);
  });

  it('accepts an http license URI in a record', () => {
    expectValid(parseLicenseUri('http://rightsstatements.org/vocab/InC/1.0/'));
  });

  it('rejects a javascript: license URI with invalidFormat at its path', () => {
    expectOnlyIssue(parseLicenseUri('javascript:alert(1)'), ['rights', 'license', 'uri'], 'invalidFormat');
  });
});
