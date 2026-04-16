export default {
  provider: 'claude',        // 'claude' | 'openai' | 'gemini' | 'ollama'
  projectType: 'auto',       // 'auto' | 'typescript' | 'python' | 'dotnet' | 'react-native'

  providers: {
    claude:  { apiKey: process.env.ANTHROPIC_API_KEY, model: 'claude-sonnet-4-20250514' },
    openai:  { apiKey: process.env.OPENAI_API_KEY,    model: 'gpt-4o' },
    gemini:  { apiKey: process.env.GEMINI_API_KEY,    model: 'gemini-1.5-pro' },
    ollama:  { baseUrl: 'http://localhost:11434',      model: 'codellama' },
  },

  include: ['src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js', '**/*.py', '**/*.cs'],
  exclude: ['node_modules', 'dist', 'build', '.git', '**/*.test.*', '**/*.spec.*'],

  output: {
    readme:    'README.md',
    apiDocs:   'docs/api.md',
    inlineComments: true,    // inject JSDoc/docstrings back into source
  },

  diff: {
    enabled: true,           // only process files changed since last commit
    baseBranch: 'main',
  }
};