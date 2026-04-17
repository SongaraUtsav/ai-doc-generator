/**
 * Centralized configuration constants for the entire project.
 * All provider configs, defaults, and enums should be defined here.
 */

export const PROVIDER_META = {
  claude: {
    name: 'claude',
    envVar: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-sonnet-4-20250514',
    requiresKey: true,
  },
  openai: {
    name: 'openai',
    envVar: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4o',
    requiresKey: true,
  },
  gemini: {
    name: 'gemini',
    envVar: 'GEMINI_API_KEY',
    defaultModel: 'gemini-1.5-pro',
    requiresKey: true,
  },
  nvidia: {
    name: 'nvidia',
    envVar: 'NVIDIA_API_KEY',
    defaultModel: 'nvidia/llama-3.1-nemotron-70b-instruct',
    requiresKey: true,
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
  },
  ollama: {
    name: 'ollama',
    envVar: null,
    defaultModel: 'codellama',
    requiresKey: false,
    defaultBaseUrl: 'http://localhost:11434',
  },
};

export const VALID_PROVIDERS = Object.keys(PROVIDER_META);

export const DEFAULT_CONFIG = {
  provider: 'claude',
  projectType: 'auto',
  include: [
    'src/**/*.ts',
    'src/**/*.tsx',
    'src/**/*.js',
    'src/**/*.jsx',
    '**/*.py',
    '**/*.cs',
  ],
  exclude: [
    'node_modules/**',
    'dist/**',
    'build/**',
    '.git/**',
    '**/*.test.*',
    '**/*.spec.*',
    '**/__tests__/**',
    'coverage/**',
  ],
  output: {
    readme: 'README.md',
    apiDocs: 'docs/api.md',
    inlineComments: true,
  },
  diff: false,
  diffBase: 'main',
};

export const PROJECT_TYPES = [
  'auto',
  'typescript',
  'react',
  'react-native',
  'python',
  'dotnet',
];