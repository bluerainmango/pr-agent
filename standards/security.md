# Security Review Standards

## Secrets and Credentials

- **Zero** secrets in source code — use environment variables or a secrets manager
- No API keys, tokens, passwords, or credentials in:
  - Source files
  - Comments
  - Log messages
  - Error responses
  - URLs / query parameters
- Never hardcode tokens, secret keys, or passwords in any file:
  ```ts
  // ❌ Critical violation
  const SECRET_TOKEN = 'hardcoded-secret-abc123';
  const API_KEY = 'sk-prod-...';

  // ✅ Correct
  const SECRET_TOKEN = process.env.SECRET_TOKEN;
  if (!SECRET_TOKEN) throw new Error('SECRET_TOKEN env var is required');
  ```

## Logging and Information Disclosure

- **Never** log sensitive data: passwords, tokens, credit card numbers, PII
- **Never** log entire request bodies that may contain credentials:
  ```ts
  // ❌ Bad — may log password field
  console.log('Request body:', JSON.stringify(req.body));

  // ✅ Good — log only safe fields
  console.log('Request:', { method: req.method, path: req.path, userId: req.body.userId });
  ```
- Do not expose internal error details (stack traces, SQL errors) in HTTP responses to clients

## Injection Prevention

- **Always** use parameterized queries — never build SQL by string concatenation:
  ```ts
  // ❌ Critical: SQL injection vulnerability
  const query = `SELECT * FROM users WHERE id = ` + userId;

  // ✅ Correct: parameterized
  const query = 'SELECT * FROM users WHERE id = $1';
  await db.query(query, [userId]);
  ```
- Sanitize and validate any user input used in file paths (path traversal prevention)
- Validate all user inputs — use a schema validation library (e.g., `zod`, `joi`) for complex shapes

## API Response Security

- **Never** include sensitive fields (passwords, tokens, secrets) in API responses
- Strip sensitive fields before returning user objects:
  ```ts
  // ❌ Bad — returns password
  res.json(user);

  // ✅ Good — exclude sensitive fields
  const { password, ...safeUser } = user;
  res.json(safeUser);
  ```
- Return generic error messages to clients; log detailed errors server-side only

## Authentication and Authorization

- Verify authorization on every request — never rely on client-side checks alone
- Use `timingSafeEqual` (or equivalent) for token/secret comparisons to prevent timing attacks
- Validate and sanitize all path parameters before use (e.g., check that IDs are valid numbers)

## HTTP Security

- Use HTTPS in all URLs — never hardcode `http://` for production endpoints
- Validate `Content-Type` headers on incoming requests
- Set appropriate CORS origins — never use `*` in production for APIs with authentication

## Dependency Security

- Any new `npm` dependency addition should be justified in the PR description
- Prefer well-maintained packages with recent commits
- Check for known vulnerabilities: `npm audit` before adding packages
