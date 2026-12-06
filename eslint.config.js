import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'boli-guru-angular-java/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
