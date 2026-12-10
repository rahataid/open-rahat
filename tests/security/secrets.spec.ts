import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { root } from '../support/processes';

const secretlint = path.join(root, 'node_modules/.bin/secretlint');

function scan(files: string[], cwd = root) {
  return spawnSync(
    secretlint,
    ['--secretlintrc', path.join(root, '.secretlintrc.json'), '--no-glob', ...files],
    { cwd, encoding: 'utf8' },
  );
}

/** Everything git would commit: tracked files plus new files that are not ignored. */
function committableFiles(): string[] {
  return execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean);
}

// What the scanner's preset misses: other private key types, named chain keys and the
// local database password. An unnamed hex value cannot be told apart from a hash.
const ALSO_FORBIDDEN = [
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----(?:\r|\n|\\n|[\w-]+: .*)*[A-Za-z0-9+/=]{16,}/,
  /(?:private|secret)[_-]?key\w*["']?\s*[:=]\s*["']?(?:0x)?[0-9a-f]{64}\b/i,
  /POSTGRES_PASSWORD\s*[:=]\s*["']?[A-Za-z0-9+/=_-]{8,}/,
];

const forbidden = (content: string) => ALSO_FORBIDDEN.some((pattern) => pattern.test(content));

describe('secrets', () => {
  it('finds none in the files that would be committed', () => {
    const files = committableFiles();
    expect(files).toContain('package.json');

    const result = scan(files);

    expect({ status: result.status, report: result.stdout }).toEqual({ status: 0, report: '' });
    expect(files.filter((file) => forbidden(readFileSync(path.join(root, file), 'utf8')))).toEqual(
      [],
    );
  });

  // Every sample is generated here and discarded.
  it.each([
    [
      'an ed25519 key',
      () =>
        generateKeyPairSync('ed25519', {
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
          publicKeyEncoding: { type: 'spki', format: 'pem' },
        }).privateKey,
    ],
    [
      'a secp256k1 key',
      () =>
        generateKeyPairSync('ec', {
          namedCurve: 'secp256k1',
          privateKeyEncoding: { type: 'sec1', format: 'pem' },
          publicKeyEncoding: { type: 'spki', format: 'pem' },
        }).privateKey,
    ],
    ['a named chain key', () => `DEPLOYER_PRIVATE_KEY=0x${randomBytes(32).toString('hex')}`],
    ['a database password', () => `POSTGRES_PASSWORD=${randomBytes(24).toString('hex')}`],
  ])('would also catch %s', (_label, sample) => {
    expect(forbidden(sample())).toBe(true);
  });

  it('would catch a private key (the scanner is really working)', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'openrahat-secret-'));
    try {
      // Generated here and discarded, so no key is ever stored in the repository.
      const { privateKey } = generateKeyPairSync('rsa', {
        modulusLength: 2048,
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        publicKeyEncoding: { type: 'spki', format: 'pem' },
      });
      writeFileSync(path.join(directory, 'leaked.pem'), privateKey);

      expect(scan(['leaked.pem'], directory).status).toBe(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('never lets local environment files be committed', () => {
    const committed = committableFiles().filter((file) => /(^|\/)\.env(\.|$)/.test(file));

    expect(committed).toEqual(['.env.example']);
  });
});
