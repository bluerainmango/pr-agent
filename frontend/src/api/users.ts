// ⚠️ POC: 의도적 coding standards 위반 포함
// 위반 1: 하드코딩된 API URL (security standard 위반 - 환경변수 사용해야 함)
// 위반 2: any 타입 사용 (TypeScript standard 위반)
// 위반 3: 에러 핸들링 없음 (general standard 위반)

const API_BASE_URL = 'http://localhost:3001'; // ❌ 하드코딩 - 환경변수 사용해야 함

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

// ❌ 위반: 반환 타입이 any (TypeScript standards: never use `any`)
export async function fetchUsers(): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/api/users`);
  const data = await response.json(); // ❌ 위반: 에러 처리 없음 (response.ok 체크 누락)
  return data;
}

// ❌ 위반: any 파라미터 타입
export async function createUser(userData: any): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/api/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userData),
  });
  return response.json(); // ❌ 위반: 에러 처리 없음
}

// ❌ 위반: 삭제 함수에 확인 로직 없음, void 반환 타입 누락
export async function deleteUser(id: number) {
  await fetch(`${API_BASE_URL}/api/users/${id}`, { method: 'DELETE' });
}
