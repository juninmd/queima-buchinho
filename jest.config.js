module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    collectCoverage: true,
    coverageDirectory: 'coverage',
    testMatch: ['**/tests/**/*.test.ts'],
    moduleNameMapper: {
        // @ai-sdk/openai-compatible >= 3 é ESM-only e nenhum teste precisa do real:
        // sempre substituído. `ai` já tem mock manual em __mocks__/ai.ts (convenção
        // nativa do Jest p/ pacotes de node_modules, usada quando algum teste chama jest.mock('ai')).
        '^@ai-sdk/openai-compatible$': '<rootDir>/tests/__mocks__/ai-sdk-openai-compatible.ts',
        // web-push >= 4 também é ESM-only (sem export default); os testes que usam push
        // declaram o próprio jest.mock('web-push').
        '^web-push$': '<rootDir>/tests/__mocks__/web-push.ts'
    },
    coverageThreshold: {
        global: { lines: 70, functions: 70 }
    },
    transform: {
        '^.+\\.tsx?$': ['ts-jest', { diagnostics: false }],
        // parse5 8 e css-what 8 (overrides de segurança do cheerio) e o entities só existem como ESM.
        '/node_modules/(parse5|entities|css-what)/.+\\.js$': ['ts-jest', { diagnostics: false, tsconfig: { allowJs: true } }]
    },
    // O lookahead aceita o caminho direto (bun) e o do store virtual do pnpm, que o CI usa.
    transformIgnorePatterns: ['/node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(?:parse5|entities|css-what)/)']
};
