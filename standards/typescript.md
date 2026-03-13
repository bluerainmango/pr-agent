# TypeScript Coding Standards

## Type Safety

- **Never** use `any` type. Use `unknown` with type guards if the type is truly unknown:
  ```ts
  // ❌ Bad
  function process(data: any) { ... }

  // ✅ Good
  function process(data: unknown) {
    if (typeof data === 'string') { ... }
  }
  ```
- Avoid type assertions (`as SomeType`) unless there is no alternative
- Enable `strict: true` in `tsconfig.json`
- Use `readonly` for properties that should not be mutated after construction
- Prefer `interface` for public API shapes, `type` for unions/intersections

## Null Handling

- Use optional chaining (`?.`) and nullish coalescing (`??`) instead of `if/else` null checks
- Do not use non-null assertions (`!`) unless the value is guaranteed non-null by invariant
- Document all non-null assertions with a comment explaining the invariant

## React-specific (TypeScript)

- Always type component props with explicit interfaces — no implicit `any` from untyped `props`
- Use `useState<SpecificType>()` — never `useState<any>()`
- `useEffect` callbacks must not be async directly; use an IIFE or a named inner function:
  ```ts
  // ❌ Bad
  useEffect(async () => { await fetchData(); }, []);

  // ✅ Good
  useEffect(() => {
    const load = async () => {
      try {
        await fetchData();
      } catch (error) {
        console.error('Failed to fetch:', error);
      }
    };
    void load();
  }, []);
  ```
- Handle loading and error states in every component that performs async operations

## Imports

- Use named imports over default imports for better refactoring support
- Group imports: external packages first, then internal modules, separated by a blank line

## Enums and Constants

- Prefer `const` objects with `as const` over TypeScript enums
- String literal union types preferred over enums for string values:
  ```ts
  // ❌ Avoid
  enum Status { Active = 'active', Inactive = 'inactive' }

  // ✅ Prefer
  const STATUS = { ACTIVE: 'active', INACTIVE: 'inactive' } as const;
  type Status = typeof STATUS[keyof typeof STATUS];
  ```

## API / Fetch

- Always validate `response.ok` before parsing:
  ```ts
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
  }
  const data = await response.json();
  ```
- Never hardcode API base URLs — use environment variables (`import.meta.env.VITE_API_URL` in Vite, `process.env.API_URL` in Node)
