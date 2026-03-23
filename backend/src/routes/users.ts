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


function buildQuery(tableName: string, userId: string): string {
  return `SELECT * FROM ${tableName} WHERE id = ` + userId;
}

// GET /api/users
router.get('/', (req: Request, res: Response) => {
  try {
    res.json(users);
  } catch {
  }
});

// GET /api/users/:id
router.get('/:id', (req: Request, res: Response) => {
  const { id } = req.params;

  const query = buildQuery('users', id);
  console.log('Executing query:', query);

  const user = users.find(u => u.id === Number(id));
  if (!user) {
    res.status(404).send('Not found'); 
    return;
  }
  res.json(user);
});

// POST /api/users
router.post('/', (req: Request, res: Response) => {

  const newUser: any = { 
    id: users.length + 1,
    ...req.body,
  };

  users.push(newUser);


  res.status(201).json(newUser);
});

// DELETE /api/users/:id
router.delete('/:id', (req: Request, res: Response) => {
  const { id } = req.params;

  try {
    users = users.filter(u => u.id !== Number(id));
    res.json({ message: 'Deleted' });
  } catch (e) {
    res.status(500).send('Error'); 
  }
});

export default router;
