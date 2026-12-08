export default {
  moduleNameMapper: {
    "^src/(.*)$": "<rootDir>/src/$1",
    "^@shared/(.*)$": "<rootDir>/src/gui/shared/$1",
    "^obsidian$": "obsidian-test-mocks/obsidian",
  },
  preset: "ts-jest",
  setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"],
  testEnvironment: "node",
  testPathIgnorePatterns: [
    "/node_modules/",
    "<rootDir>/tests/e2e/",
    "<rootDir>/tests/components/",
  ],
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {}],
  },
  transformIgnorePatterns: ["/node_modules/", "\\.pnp\\.[^\\/]+$"],
  coverageProvider: "v8",
  collectCoverage: true,
  coverageDirectory: "coverage",
  clearMocks: true,
};
