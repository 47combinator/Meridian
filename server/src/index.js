import express from 'express';
import cors from 'cors';
import { initDatabase } from './models/database.js';
import { initVault } from './services/vault.js';
import notesRouter from './routes/notes.js';
import searchRouter from './routes/search.js';
import graphRouter from './routes/graph.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Initialize and start
async function start() {
  const db = await initDatabase();
  initVault();

  // Make db available to routes
  app.use((req, res, next) => {
    req.db = db;
    next();
  });

  // Routes
  app.use('/api/notes', notesRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/graph', graphRouter);

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.listen(PORT, () => {
    console.log(`\n  ✦ Meridian server running on http://localhost:${PORT}\n`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
