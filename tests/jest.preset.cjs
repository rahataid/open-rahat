const path = require('node:path');

// Black-box suites: they run the compiled applications, so `pnpm build` comes first.
module.exports = (suite) => ({
  rootDir: path.join(__dirname, suite),
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: path.join(__dirname, 'tsconfig.json') }],
  },
  testTimeout: 120_000,
});
