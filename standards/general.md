# General Coding Standards

## Naming Conventions

- Use descriptive, intention-revealing names for all identifiers
- Boolean variables and functions must use `is`, `has`, `should`, or `can` prefixes (e.g., `isLoading`, `hasPermission`)
- Constants must be `SCREAMING_SNAKE_CASE`
- Avoid abbreviations unless universally understood (e.g., `url`, `id`, `ctx`)
- Function names must be verbs or verb phrases (e.g., `fetchUsers`, `validateInput`)

### Identifier casing rules (repo convention)

| Identifier type | Convention | Example |
|---|---|---|
| Global / module-level constants | `UPPER_CASE_WITH_UNDERSCORES` | `MAX_RETRY_COUNT`, `API_BASE_URL` |
| Functions and methods | `camelCase`, verb-first | `getUserById`, `handleSubmit` |
| Classes, interfaces, type aliases | `PascalCase` | `UserProfile`, `ApiError` |
| React components | `PascalCase`, one per file, filename matches | `UserList.tsx` → `UserList` |
| Utility / module files | `kebab-case` | `user-service.ts`, `date-utils.ts` |
| Directories | `kebab-case` | `api-clients/`, `shared-hooks/` |
| Private class members | `_` prefix | `_internalCache`, `_retryCount` |

### Event handler naming

- Event handler functions must be prefixed with `handle`, **not** `on`:
  ```ts
  // ❌ Bad
  const onButtonClick = () => { ... };

  // ✅ Good
  const handleButtonClick = () => { ... };
  ```
- Props that *accept* a handler may use the `on` prefix (e.g., `onClick`, `onSubmit`) — this is the caller's API, not the implementation.

## Variable & Function Declaration Style

- Always prefer `const` over `let`; **never** use `var`
- Use arrow functions for callbacks and inline expressions; use named `function` declarations for top-level functions:
  ```ts
  // ❌ Bad — var, and arrow function for top-level
  var MAX = 10;
  const fetchUsers = async () => { ... };

  // ✅ Good
  const MAX = 10;
  async function fetchUsers() { ... }
  ```
- Destructure objects and arrays at the call site when using 2 or more properties:
  ```ts
  // ❌ Bad
  function greet(user: User) {
    return `Hello, ${user.name} (${user.role})`;
  }

  // ✅ Good
  function greet({ name, role }: User) {
    return `Hello, ${name} (${role})`;
  }
  ```

## Import Order

Imports must be grouped in the following order, with a blank line between each group:

1. Node.js built-ins (e.g., `path`, `fs`)
2. External packages (e.g., `react`, `express`)
3. Internal absolute imports (e.g., `@/utils/...`)
4. Relative imports (e.g., `./types`, `../hooks/useAuth`)

```ts
// ✅ Correct order
import path from 'path';

import { Router } from 'express';
import { z } from 'zod';

import { db } from '@/lib/database';

import type { User } from './types';
import { validateUser } from './validators';
```

## Magic Numbers and Strings

- **Never** use inline magic numbers — extract to a named `const`:
  ```ts
  // ❌ Bad
  if (retries > 3) { ... }
  setTimeout(fn, 5000);

  // ✅ Good
  const MAX_RETRIES = 3;
  const RETRY_DELAY_MS = 5_000;
  if (retries > MAX_RETRIES) { ... }
  setTimeout(fn, RETRY_DELAY_MS);
  ```
- String literals used in more than one place must be extracted to a named constant.

## Function Design

- Functions must do one thing only (Single Responsibility Principle)
- Maximum function length: 50 lines
- Maximum parameters: 4. Use an options object if more are needed
- All functions must have explicit return types

## Error Handling

- **Never** swallow errors silently — always log or rethrow
- Use typed errors, not generic `Error` objects
- `async` functions must have `try/catch` or propagate via Promise rejection
- Never use empty `catch` blocks — at minimum, log the error:
  ```ts
  // ❌ Bad
  try { ... } catch {}

  // ✅ Good
  try { ... } catch (error) {
    console.error('Operation failed:', error);
    throw error;
  }
  ```
- Always check `response.ok` after `fetch()` before calling `.json()`

## Async / Promises

- **Never** leave floating Promises — always `await` or `.catch()`
- Use `async/await` consistently — do not mix with `.then()/.catch()` chains
- Use `Promise.all()` for concurrent independent async operations

## Comments

- Write self-documenting code; comments should explain **WHY**, not **WHAT**
- All public APIs must have JSDoc comments
- Remove commented-out code before merging
- `TODO` comments must include a ticket reference: `// TODO(TICKET-123): description`
- **Never** leave debug `console.log` statements in production code

## Code Duplication

- Apply DRY — extract repeated logic into shared utilities
- Maximum 3 lines of duplication before extraction is required
