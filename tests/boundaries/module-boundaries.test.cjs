// Runs the real ESLint configuration in a throwaway workspace where the forbidden
// dependencies are actually declared. An undeclared import cannot be resolved under pnpm,
// so the lint rule ignores it (the compiler rejects it instead).
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');

const app = (tags) => ({ projectType: 'application', tags });
const lib = (tags) => ({ projectType: 'library', tags });

// name -> [directory, nx settings, declared workspace dependencies]
const projects = {
  contracts: ['packages/contracts', lib(['type:contracts', 'scope:engine']), ['api', 'engine']],
  api: ['apps/api', app(['type:app', 'scope:engine']), []],
  web: ['apps/web', app(['type:app', 'scope:engine']), ['api', 'contracts']],
  core: ['packages/core', lib(['scope:core', 'scope:engine']), ['plugin', 'contracts', 'untagged']],
  plugin: ['plugins/sample', lib(['scope:plugin', 'scope:engine']), []],
  cloud: ['packages/cloud', lib(['scope:cloud']), []],
  untagged: ['packages/untagged', lib([]), []],
  engine: ['packages/engine', lib(['scope:engine']), ['cloud']],
};

let fixture;

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function run(command, args, input) {
  return spawnSync(path.join(root, 'node_modules', '.bin', command), args, {
    cwd: fixture,
    input,
    encoding: 'utf8',
    env: { ...process.env, NX_DAEMON: 'false', NX_WORKSPACE_ROOT_PATH: fixture },
  });
}

function lint(from, specifier, extension = 'ts') {
  const filename = `${projects[from][0]}/src/index.${extension}`;
  const result = run(
    'eslint',
    ['--stdin', '--stdin-filename', filename, '--format', 'json'],
    `import '${specifier}';\n`,
  );
  const [report] = JSON.parse(result.stdout);
  return report.messages;
}

function boundaryMessages(from, specifier, extension) {
  return lint(from, specifier, extension)
    .filter((m) => m.ruleId === '@nx/enforce-module-boundaries')
    .map((m) => m.messageId);
}

beforeAll(() => {
  fixture = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'openrahat-boundaries-')));
  for (const file of ['eslint.config.mjs', 'nx.json']) {
    fs.copyFileSync(path.join(root, file), path.join(fixture, file));
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(fixture, 'node_modules'));
  writeJson(path.join(fixture, 'package.json'), { name: 'fixture', private: true });
  fs.writeFileSync(
    path.join(fixture, 'pnpm-workspace.yaml'),
    'packages:\n  - apps/*\n  - packages/*\n  - plugins/*\n',
  );

  for (const [name, [directory, nx, dependencies]] of Object.entries(projects)) {
    const home = path.join(fixture, directory);
    writeJson(path.join(home, 'package.json'), {
      name: `@openrahat/${name}`,
      version: '0.0.0',
      private: true,
      exports: { '.': './src/index.ts' },
      dependencies: Object.fromEntries(dependencies.map((d) => [`@openrahat/${d}`, 'workspace:*'])),
      nx,
    });
    fs.mkdirSync(path.join(home, 'src'), { recursive: true });
    fs.writeFileSync(path.join(home, 'src', 'index.ts'), 'export {};\n');
    for (const dependency of dependencies) {
      const link = path.join(home, 'node_modules', '@openrahat', dependency);
      fs.mkdirSync(path.dirname(link), { recursive: true });
      fs.symlinkSync(path.join(fixture, projects[dependency][0]), link);
    }
  }

  // The rule is skipped without a project graph, so build one first.
  execFileSync(path.join(root, 'node_modules', '.bin', 'nx'), ['show', 'projects'], {
    cwd: fixture,
    env: { ...process.env, NX_DAEMON: 'false', NX_WORKSPACE_ROOT_PATH: fixture },
  });
}, 60_000);

afterAll(() => {
  if (fixture) fs.rmSync(fixture, { recursive: true, force: true });
});

describe('module boundaries', () => {
  it.each([
    ['contracts importing an app', 'contracts', '@openrahat/api', 'noImportsOfApps'],
    ['one app importing another', 'web', '@openrahat/api', 'noImportsOfApps'],
    ['core importing a plugin', 'core', '@openrahat/plugin', 'notTagsConstraintViolation'],
    [
      'the engine importing cloud code',
      'engine',
      '@openrahat/cloud',
      'onlyTagsConstraintViolation',
    ],
    [
      'core importing an untagged package',
      'core',
      '@openrahat/untagged',
      'onlyTagsConstraintViolation',
    ],
    [
      'contracts importing a non-contract',
      'contracts',
      '@openrahat/engine',
      'onlyTagsConstraintViolation',
    ],
    [
      'a relative path into another project',
      'web',
      '../../api/src/index',
      'noRelativeOrAbsoluteImportsAcrossLibraries',
    ],
  ])(
    'rejects %s',
    (_label, from, specifier, messageId) => {
      expect(boundaryMessages(from, specifier)).toContain(messageId);
    },
    60_000,
  );

  it.each(['mts', 'cts', 'jsx'])(
    'also checks .%s files',
    (extension) => {
      expect(boundaryMessages('web', '@openrahat/api', extension)).toContain('noImportsOfApps');
    },
    60_000,
  );

  it.each(['@rahat/cloud', '@rahat/cloud-client', '@rahat-cloud/billing'])(
    'rejects the external cloud package %s',
    (specifier) => {
      expect(lint('core', specifier).map((m) => m.ruleId)).toContain('no-restricted-imports');
    },
    60_000,
  );

  it.each([
    ['an app', 'web'],
    ['core', 'core'],
  ])(
    'allows %s to import contracts',
    (_label, from) => {
      expect(boundaryMessages(from, '@openrahat/contracts')).toEqual([]);
    },
    60_000,
  );

  // Folders only: macOS drops .DS_Store files beside the projects.
  const workspaceProjects = ['apps', 'packages'].flatMap((folder) =>
    fs
      .readdirSync(path.join(root, folder), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${folder}/${entry.name}`),
  );

  it.each(workspaceProjects)('%s carries the tags the rules depend on', (directory) => {
    const { nx } = require(path.join(root, directory, 'package.json'));

    expect(nx.tags).toEqual(expect.arrayContaining([expect.stringMatching(/^scope:/)]));
    if (directory.startsWith('apps/')) {
      expect(nx).toMatchObject({ projectType: 'application' });
      expect(nx.tags).toContain('type:app');
    }
    if (directory === 'packages/contracts') expect(nx.tags).toContain('type:contracts');
  });
});
