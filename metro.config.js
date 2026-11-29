// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite's web backend (wa-sqlite) ships a .wasm file that Metro's web
// bundler doesn't resolve by default — it's not in the default assetExts list.
config.resolver.assetExts.push('wasm');

module.exports = config;
