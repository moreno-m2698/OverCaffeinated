const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web build loads a WebAssembly file as an asset (feature 003 rule S2, D18).
// The web app sends no cross-origin headers on purpose: storage uses only the async API,
// which doesn't need cross-origin isolation, so any static host works.
config.resolver.assetExts.push('wasm');

module.exports = config;
