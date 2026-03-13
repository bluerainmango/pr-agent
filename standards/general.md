# General Coding Standards

## Naming Conventions

- Use descriptive, intention-revealing names for all identifiers
- Boolean variables and functions must use `is`, `has`, `should`, or `can` prefixes (e.g., `isLoading`, `hasPermission`)
- Constants must be `SCREAMING_SNAKE_CASE`
- Avoid abbreviations unless universally understood (e.g., `url`, `id`, `ctx`)
- Function names must be verbs or verb phrases (e.g., `fetchUsers`, `validateInput`)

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
