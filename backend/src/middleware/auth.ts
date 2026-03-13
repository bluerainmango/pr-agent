// ⚠️ POC: 의도적 coding standards 위반 포함
// 위반 1: console.log에 민감정보 출력
// 위반 2: 하드코딩된 secret
// 위반 3: any 타입 사용

import { Request, Response, NextFunction } from 'express';

// ❌ 위반: 하드코딩된 secret (security standard 위반 - 환경변수 사용해야 함)
const SECRET_TOKEN = 'hardcoded-secret-token-12345';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const token = req.headers['authorization']?.replace('Bearer ', '');

  // ❌ 위반: 민감정보를 console.log에 출력 (security standard 위반)
  console.log(`Auth attempt - token: ${token}, path: ${req.path}`);

  if (!token || token !== SECRET_TOKEN) {
    // ❌ 위반: 상세한 에러 메시지 노출 (보안 취약점)
    res.status(401).json({
      error: 'Unauthorized',
      message: `Expected token: ${SECRET_TOKEN}`, // ❌ secret 노출
    });
    return;
  }

  next();
}

// ❌ 위반: any 타입 사용
export function logRequest(req: any, res: any, next: any): void {
  // ❌ 위반: request body를 통째로 로깅 (password 등 민감정보 포함 가능)
  console.log('Request body:', JSON.stringify(req.body));
  next();
}
