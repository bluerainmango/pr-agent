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

### React conventions (repo-specific)

- **One component per file** — filename must match the component name (`UserList.tsx` exports `UserList`)
- Custom hooks must be prefixed with `use` — `useUserData`, `useAuthToken`, not `getUserData`
- **Never use array index as a `key` prop** — always use a stable, unique ID from the data:
  ```tsx
  // ❌ Bad
  {users.map((user, index) => <UserRow key={index} user={user} />)}

  // ✅ Good
  {users.map(user => <UserRow key={user.id} user={user} />)}
  ```
- Do not create inline object or array literals inside JSX props — they cause unnecessary re-renders; extract to a `const` above the `return`:
  ```tsx
  // ❌ Bad
  <Chart options={{ color: 'blue', size: 12 }} />

  // ✅ Good
  const chartOptions = { color: 'blue', size: 12 } as const;
  return <Chart options={chartOptions} />;
  ```

### Data fetching conventions

- Prefer a dedicated custom hook (e.g., `useUsers`) over writing `fetch` calls directly inside `useEffect`
- Always explicitly type the expected shape of API responses — never rely on `any` inferred from `response.json()`:
  ```ts
  // ❌ Bad
  const data = await response.json(); // data is any

  // ✅ Good
  const data = await response.json() as User[];
  // or use a validation library (zod) to parse and type simultaneously
  ```

## Type Naming Conventions

- Interfaces: `PascalCase`, **no** `I` prefix — `UserProfile` not `IUserProfile`
- Type aliases: `PascalCase` — `ApiResponse<T>`, `ValidationResult`
- Generic type parameters: single uppercase letter or short descriptive name — `T`, `TData`, `TError`
- Avoid naming collisions between a type and its runtime value by appending `Type` or `Schema` to one of them

```ts
// ❌ Bad
interface IUserService { ... }
type apiResponse = { ... };

// ✅ Good
interface UserService { ... }
type ApiResponse<TData> = { data: TData; error: string | null };
```

## Function Signatures

- Always declare explicit return types on **exported** functions (return type inference is allowed for private/local helpers)
- Use object destructuring for functions that take **3 or more** parameters — never a long positional list:
  ```ts
  // ❌ Bad
  function createUser(name: string, email: string, role: string, isActive: boolean) { ... }

  // ✅ Good
  interface CreateUserParams {
    name: string;
    email: string;
    role: string;
    isActive: boolean;
  }
  function createUser({ name, email, role, isActive }: CreateUserParams): Promise<User> { ... }
  ```
- Prefer separate, narrowly-typed functions over a single function with many optional parameters

## Export Style

- Prefer **named exports** over default exports; default exports are only acceptable for React page/route components
- Do not mix named and default exports in the same file
  ```ts
  // ❌ Bad (utility file)
  export default function formatDate() { ... }

  // ✅ Good
  export function formatDate() { ... }
  ```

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
