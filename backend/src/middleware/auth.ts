// ⚠️ POC: Intentional coding standards violations included
// Violation 1: sensitive data logged via console.log
// Violation 2: hardcoded secret
// Violation 3: use of any type

import { Request, Response, NextFunction } from 'express';

// ❌ Violation: hardcoded secret (security standard violation — use an environment variable)
const SECRET_TOKEN = 'hardcoded-secret-token-12345';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const token = req.headers['authorization']?.replace('Bearer ', '');

  // ❌ Violation: sensitive data logged via console.log (security standard violation)
  console.log(`Auth attempt - token: ${token}, path: ${req.path}`);

  if (!token || token !== SECRET_TOKEN) {
    // ❌ Violation: detailed error message exposed (security vulnerability)
    res.status(401).json({
      error: 'Unauthorized',
      message: `Expected token: ${SECRET_TOKEN}`, // ❌ secret exposed
    });
    return;
  }

  next();
}

// ❌ Violation: any type used
export function logRequest(req: any, res: any, next: any): void {
  // ❌ Violation: logging the entire request body (may contain sensitive data like passwords)
  console.log('Request body:', JSON.stringify(req.body));
  next();
}
