// ⚠️ POC: Intentional coding standards violations included
// Violation 1: SQL string concatenation (injection vulnerability)
// Violation 2: empty catch block
// Violation 3: overuse of any type
// Violation 4: inconsistent error response format

import { Router, Request, Response } from 'express';

const router = Router();

// In-memory "DB" (for POC)
let users = [
  { id: 1, name: 'Alice Kim', email: 'alice@example.com', role: 'admin', password: 'secret123' },
  { id: 2, name: 'Bob Lee',  email: 'bob@example.com',  role: 'user',  password: 'pass456' },
];

// // ❌ Violation: simulates a SQL injection-vulnerable pattern (pattern only, no real DB)
// function buildQuery(tableName: string, userId: string): string {
//   // ❌ Violation: query built via string concatenation (should use a parameterized query)
//   return `SELECT * FROM ${tableName} WHERE id = ` + userId;
// }

// // GET /api/users
// router.get('/', (req: Request, res: Response) => {
//   try {
//     // ❌ Violation: password field included in response (sensitive data exposure)
//     res.json(users);
//   } catch {
//     // ❌ Violation: empty catch block (error silently ignored)
//   }
// });

// // GET /api/users/:id
// router.get('/:id', (req: Request, res: Response) => {
//   const { id } = req.params;

//   // ❌ Violation: SQL injection pattern (dangerous if connected to a real DB)
//   const query = buildQuery('users', id); // ❌ parameterized query not used
//   console.log('Executing query:', query); // ❌ Violation: logging SQL queries

//   // ❌ Violation: no input validation (not checking if value is a number)
//   const user = users.find(u => u.id === Number(id));
//   if (!user) {
//     res.status(404).send('Not found'); // ❌ Violation: inconsistent response format (other endpoints return JSON)
//     return;
//   }
//   res.json(user); // ❌ Violation: includes password field
// });

// // POST /api/users
// router.post('/', (req: Request, res: Response) => {
//   // ❌ Violation: no input validation (should use a schema validation library)
//   const newUser: any = { // ❌ any type
//     id: users.length + 1,
//     ...req.body,
//   };

//   users.push(newUser);

//   // ❌ Violation: response includes password in the created resource
//   res.status(201).json(newUser);
// });

// // DELETE /api/users/:id
// router.delete('/:id', (req: Request, res: Response) => {
//   const { id } = req.params;

//   try {
//     users = users.filter(u => u.id !== Number(id));
//     res.json({ message: 'Deleted' });
//   } catch (e) {
//     // ❌ Violation: error silently ignored without logging
//     res.status(500).send('Error'); // ❌ error details lost
//   }
// });

export default router;
