import js from '@eslint/js';
import globals from 'globals';

export default [
    {ignores: ['reports/**', 'coverage/**', 'tests/fixtures/originalMinimax.js']},
    js.configs.recommended,
    {
        files: ['src/**/*.js'],
        languageOptions: {globals: globals.browser}
    },
    {
        files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
        languageOptions: {globals: globals.node}
    },
    {
        rules: {
            eqeqeq: ['error', 'always', {null: 'ignore'}],
            'no-constant-binary-expression': 'error',
            'no-return-assign': 'error',
            'no-unmodified-loop-condition': 'error',
            'require-atomic-updates': 'error'
        }
    }
];
