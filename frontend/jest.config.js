/**
 * Jest config. Tests live next to the code they test: *.test.ts / *.test.tsx.
 * @swc/jest transpiles TypeScript + JSX (ts-jest can't drive TypeScript 7's native compiler).
 * Type-checking of the tests happens in `npm run build` instead (tsconfig.test.json).
 * @type {import('jest').Config}
 */
export default {
    testEnvironment: 'jsdom',
    setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
    transform: {
        '^.+\\.(t|j)sx?$': [
            '@swc/jest',
            { jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } } } },
        ],
    },
    moduleNameMapper: {
        // CSS modules: styles.badge → "badge", so tests can still find class names
        '\\.css$': 'identity-obj-proxy',
        // Images/fonts imported by components
        '\\.(png|jpe?g|gif|svg|webp|woff2?)$': '<rootDir>/test/fileStub.js',
    },
    // Code that reads import.meta.env (api/mockMode.ts) can't run under Jest: mock the hook or api module instead.
    testPathIgnorePatterns: ['/node_modules/', '/dist/'],
}
