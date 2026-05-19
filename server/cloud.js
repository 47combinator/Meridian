/**
 * Meridian Cloud Server
 * Stores notes temporarily until the laptop syncs them to the vault.
 * Deploy this to Render.com (free tier).
 */

import express from 'express';
import cors from 'cors';
import { nanoid } from 'nanoid';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// In-memory note storage (persists as long as server is running)
const notes = new Map();

// ─── CREATE NOTE ───
app.post('/api/notes', (req, res) => {
  const { title, content, type, source_thought, tags, suggested_moc, suggested_folder, related_existing_notes, questions } = req.body;
  
  if (!title) return res.status(400).json({ error: 'Title required' });

  const note = {
    id: nanoid(12),
    title,
    content: content || '',
    type: type || 'fleeting',
    source_thought: source_thought || '',
    tags: tags || [],
    suggested_moc: suggested_moc || null,
    suggested_folder: suggested_folder || '0 Inbox',
    related_existing_notes: related_existing_notes || [],
    questions: questions || [],
    created_at: new Date().toISOString(),
    synced: false,
  };

  notes.set(note.id, note);
  console.log(`  + Note: "${note.title}" (${note.type}) [${note.tags.join(', ')}]`);
  res.json(note);
});

// ─── GET ALL NOTES ───
app.get('/api/notes', (req, res) => {
  const { synced } = req.query;
  let result = Array.from(notes.values());
  
  if (synced === 'false') result = result.filter(n => !n.synced);
  if (synced === 'true') result = result.filter(n => n.synced);
  
  result.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ notes: result, total: result.length });
});

// ─── GET SINGLE NOTE ───
app.get('/api/notes/:id', (req, res) => {
  const note = notes.get(req.params.id);
  if (!note) return res.status(404).json({ error: 'Not found' });
  res.json(note);
});

// ─── MARK NOTES AS SYNCED (called by laptop sync script) ───
app.post('/api/notes/mark-synced', (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: 'ids array required' });

  let count = 0;
  for (const id of ids) {
    const note = notes.get(id);
    if (note) { note.synced = true; count++; }
  }
  console.log(`  ✓ Marked ${count} notes as synced`);
  res.json({ synced: count });
});

// ─── DELETE NOTE ───
app.delete('/api/notes/:id', (req, res) => {
  notes.delete(req.params.id);
  res.json({ ok: true });
});

// ─── SEARCH ───
app.get('/api/search', (req, res) => {
  const { q } = req.query;
  if (!q) return res.json({ results: [] });
  const query = q.toLowerCase();
  const results = Array.from(notes.values()).filter(n =>
    n.title.toLowerCase().includes(query) ||
    n.content.toLowerCase().includes(query) ||
    n.tags.some(t => t.includes(query))
  );
  res.json({ results });
});

// ─── HEALTH ───
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    notes: notes.size,
    unsynced: Array.from(notes.values()).filter(n => !n.synced).length,
    uptime: process.uptime()
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  ✦ Meridian Cloud Server`);
  console.log(`  ✓ Port: ${PORT}`);
  console.log(`  ✓ Ready to receive notes\n`);
});
