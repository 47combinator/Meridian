import { Router } from 'express';
import { findSimilarNotes } from '../ai/orchestrator.js';

const router = Router();

/**
 * POST /api/search
 * Semantic search across all notes
 */
router.post('/', async (req, res) => {
  try {
    const { query, limit = 10 } = req.body;

    if (!query || query.trim().length === 0) {
      return res.status(400).json({ error: 'Query cannot be empty' });
    }

    const db = req.db;
    const results = await findSimilarNotes(db, query, null, limit);

    // Enrich results with tags
    const enriched = results.map(result => {
      const tags = db.prepare(`
        SELECT t.name FROM tags t
        JOIN note_tags nt ON nt.tag_id = t.id
        WHERE nt.note_id = ?
      `).all(result.id).map(t => t.name);

      return { ...result, tags };
    });

    res.json({ results: enriched, query });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Search failed', details: error.message });
  }
});

/**
 * GET /api/search/text?q=...
 * Simple text search fallback
 */
router.get('/text', (req, res) => {
  const db = req.db;
  const { q, limit = 20 } = req.query;

  if (!q) {
    return res.status(400).json({ error: 'Query parameter q is required' });
  }

  const notes = db.prepare(`
    SELECT n.*, GROUP_CONCAT(DISTINCT t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    WHERE n.title LIKE ? OR n.content LIKE ? OR n.source_thought LIKE ?
    GROUP BY n.id
    ORDER BY n.updated_at DESC
    LIMIT ?
  `).all(`%${q}%`, `%${q}%`, `%${q}%`, parseInt(limit)).map(n => ({
    ...n,
    tags: n.tags ? n.tags.split(',') : []
  }));

  res.json({ results: notes, query: q });
});

export default router;
