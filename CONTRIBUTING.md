# Contributing to GrokBot Webhook Bridge

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/grokbot-webhook-bridge.git
   cd grokbot-webhook-bridge
   ```
3. **Install dependencies**:
   ```bash
   npm install
   ```
4. **Create a branch** for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Workflow

### Running Locally

```bash
# Start the development server
npm run dev

# The worker will be available at http://localhost:8787
```

### Testing

We use [Vitest](https://vitest.dev/) with the Cloudflare Workers test pool.

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Code Quality

```bash
# Type checking
npm run typecheck

# Linting
npm run lint

# Fix lint errors
npm run lint:fix

# Run all checks
npm run check
```

## Code Style

- **TypeScript**: All code must be written in TypeScript with strict mode enabled
- **Formatting**: Follow the ESLint configuration in `.eslintrc.json`
- **Naming**: Use camelCase for variables/functions, PascalCase for types/classes
- **Comments**: Write self-documenting code; add comments only for complex logic
- **Error Handling**: Use the structured error classes from `src/errors.ts`

## Project Structure

```
grokbot-webhook-bridge/
├── src/
│   ├── index.ts           # Worker entry point and routing
│   ├── types.ts           # TypeScript type definitions
│   ├── errors.ts          # Structured error classes
│   ├── utils.ts           # Utility functions
│   ├── middleware/        # Authentication and rate limiting
│   │   ├── auth.ts
│   │   └── rate-limit.ts
│   ├── routes/            # Request handlers
│   │   ├── voice.ts
│   │   ├── text.ts
│   │   └── reply.ts
│   └── services/          # Business logic and integrations
│       ├── stt.ts         # Speech-to-text providers
│       ├── tts.ts         # Text-to-speech providers
│       ├── webhook.ts     # Webhook client
│       └── reply-store.ts # Reply storage (KV)
├── test/                  # Test files
├── scripts/               # CLI tools
└── .github/workflows/     # CI/CD
```

## Submitting Changes

### Pull Request Process

1. **Ensure all checks pass**:
   ```bash
   npm run check
   ```

2. **Write clear commit messages**:
   - Use present tense ("Add feature" not "Added feature")
   - Keep the first line under 72 characters
   - Reference issues where applicable

3. **Update documentation**:
   - Update README.md if adding features
   - Add JSDoc comments for public APIs
   - Include examples where helpful

4. **Submit a pull request**:
   - Provide a clear description of the changes
   - Link any related issues
   - Request review from maintainers

### Pull Request Checklist

- [ ] Tests pass (`npm test`)
- [ ] Type checking passes (`npm run typecheck`)
- [ ] Linting passes (`npm run lint`)
- [ ] Documentation updated (if needed)
- [ ] Commit messages are clear
- [ ] PR description explains the changes

## Adding Features

### New STT Provider

1. Create provider in `src/services/stt.ts`
2. Implement the `STTProvider` interface
3. Add configuration options to `wrangler.toml`
4. Add tests in `test/services.test.ts`
5. Document in README.md

### New TTS Provider

1. Create provider in `src/services/tts.ts`
2. Implement the `TTSProvider` interface
3. Add configuration options
4. Add tests
5. Document in README.md

### New Endpoint

1. Create handler in `src/routes/`
2. Add route to `src/index.ts`
3. Update types in `src/types.ts`
4. Add integration tests in `test/integration.test.ts`
5. Document in README.md

## Reporting Issues

### Bug Reports

Please include:
- Clear description of the bug
- Steps to reproduce
- Expected vs actual behavior
- Environment details (Node version, Wrangler version, etc.)
- Relevant logs or error messages

### Feature Requests

Please include:
- Clear description of the feature
- Use case / motivation
- Proposed implementation (if any)
- Any alternatives considered

## Security

If you discover a security vulnerability, please **do not** open a public issue. Instead, contact the maintainers directly.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Questions?

Feel free to open an issue for questions or discussions about contributing.
