module.exports = {
  testEnvironment: "jsdom",
  setupFiles: ["<rootDir>/jest.polyfills.js"],
  roots: ["<rootDir>/src"],
  testMatch: ["**/__tests__/**/*.test.{js,jsx}"],
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  moduleNameMapper: {
    "\\.(css)$": "<rootDir>/src/__mocks__/styleMock.js",
    "\\.(png|jpe?g|svg|gif)$": "<rootDir>/src/__mocks__/fileMock.js",
  },
  transform: { "^.+\\.[jt]sx?$": "babel-jest" },
};
