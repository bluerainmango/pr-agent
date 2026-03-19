// ⚠️ POC: Intentional coding standards violations included
// Violation 1: hardcoded API URL (security standard violation — use environment variables)
// Violation 2: use of any type (TypeScript standard violation)
// Violation 3: no error handling (general standard violation)

const API_BASE_URL = 'http://localhost:3001'; // ❌ hardcoded — use an environment variable

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

// ❌ Violation: return type is any (TypeScript standards: never use `any`)
export async function fetchUsers(): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/api/users`);
  const data = await response.json(); // ❌ Violation: no error handling (missing response.ok check)
  return data;
}

// ❌ Violation: any parameter type
export async function createUser(userData: any): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/api/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  return response.json(); // ❌ Violation: no error handling
}

// ❌ Violation: no confirmation logic in delete function, missing void return type
export async function deleteUser(id: number) {
  await fetch(`${API_BASE_URL}/api/users/${id}`, { method: 'DELETE' });
}
