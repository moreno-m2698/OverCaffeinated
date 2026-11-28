/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/universal',
  // Sets the default time zone before the workers start (feature 002, PD3).
  globalSetup: '<rootDir>/jest.global-setup.js',
};
