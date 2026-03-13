// ⚠️ POC: 의도적 coding standards 위반 포함
// 위반 1: SQL 문자열 연결 (injection 취약점)
// 위반 2: 빈 catch 블록
// 위반 3: any 타입 남발
// 위반 4: 에러 응답 일관성 없음

import { Router, Request, Response } from 'express';

const router = Router();

// 인메모리 "DB" (POC용)
let users = [
  { id: 1, name: 'Alice Kim', email: 'alice@example.com', role: 'admin', password: 'secret123' },
  { id: 2, name: 'Bob Lee',  email: 'bob@example.com',  role: 'user',  password: 'pass456' },
];

// ❌ 위반: SQL 인젝션 취약 패턴 시뮬레이션 (실제 DB 없이 패턴만 보여줌)
function buildQuery(tableName: string, userId: string): string {
  // ❌ 위반: 문자열 연결로 쿼리 생성 (parameterized query 사용해야 함)
  return `SELECT * FROM ${tableName} WHERE id = ` + userId;
}

// GET /api/users
router.get('/', (req: Request, res: Response) => {
  try {
    // ❌ 위반: password 필드를 응답에 포함 (민감정보 노출)
    res.json(users);
  } catch {
    // ❌ 위반: 빈 catch 블록 (에러를 무시함)
  }
});

// GET /api/users/:id
router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;

  // ❌ 위반: SQL 인젝션 패턴 (실제 DB 연결 시 위험)
  const query = buildQuery('users', id); // ❌ 파라미터화 쿼리 미사용
  console.log('Executing query:', query); // ❌ 위반: SQL 쿼리 로깅

  // ❌ 위반: 입력값 검증 없음 (숫자인지 확인 안 함)
  const user = users.find(u => u.id === Number(id));
  if (!user) {
    res.status(404).send('Not found'); // ❌ 위반: 응답 형식 불일치 (다른 엔드포인트는 JSON)
    return;
  }
  res.json(user); // ❌ 위반: password 필드 포함
});

// POST /api/users
router.post('/', (req: Request, res: Response) => {
  // ❌ 위반: 입력값 검증 없음 (스키마 검증 라이브러리 사용해야 함)
  const newUser: any = { // ❌ any 타입
    id: users.length + 1,
    ...req.body,
  };

  users.push(newUser);

  // ❌ 위반: 생성된 리소스에 password 포함하여 응답
  res.status(201).json(newUser);
});

// DELETE /api/users/:id
router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    users = users.filter(u => u.id !== Number(id));
    res.json({ message: 'Deleted' });
  } catch (e) {
    // ❌ 위반: 에러 로깅 없이 무시
    res.status(500).send('Error'); // ❌ 에러 정보 손실
  }
});

export default router;
