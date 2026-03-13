import express from 'express';
import usersRouter from './routes/users';
import { authMiddleware, logRequest } from './middleware/auth';

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(express.json());
app.use(logRequest);
app.use('/api/users', authMiddleware, usersRouter);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`PR Review POC backend running on http://localhost:${PORT}`);
});
