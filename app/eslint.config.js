// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // The app state (src/lib/store.ts) is one mutable object, ported from the
      // website: actions change it in place, then call commit() to re-render.
      // This rule assumes the React Compiler's immutable data, which the app
      // does not use (reactCompiler is off in app.json for the same reason).
      'react-hooks/immutability': 'off',
    },
  },
]);
