import { Router } from 'express';
import { nanoid } from 'nanoid';
import { expandThought, generateEmbedding, findSimilarNotes } from '../ai/orchestrator.js';
import { saveNoteToVault } from '../services/vault.js';

const router = Router();

/**
 * POST /api/notes/capture
 * Quick thought capture + AI expansion
 */
router.post('/capture', async (req, res) => {
  try {
    const { thought, description, skipExpansion } = req.body;

    if (!thought || thought.trim().length === 0) {
      return res.status(400).json({ error: 'Thought cannot be empty' });
    }

    const db = req.db;
    const noteId = nanoid(12);

    // Find existing similar notes for context
    const similarNotes = await findSimilarNotes(db, thought);

    // AI expansion (or skip for raw capture)
    let expanded;
    if (skipExpansion) {
      expanded = {
        title: thought.substring(0, 80),
        content: `## Captured Thought\n\n${thought}${description ? `\n\n### Context\n${description}` : ''}`,
        type: 'thought',
        tags: [],
        related_concepts: [],
        questions: []
      };
    } else {
      expanded = await expandThought(thought, description, similarNotes);
    }

    // Insert note into database
    db.prepare(`
      INSERT INTO notes (id, title, content, type, source_thought, is_expanded)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(noteId, expanded.title, expanded.content, expanded.type, thought, skipExpansion ? 0 : 1);

    // Insert tags
    const tagIds = [];
    for (const tagName of (expanded.tags || [])) {
      db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').run(tagName.toLowerCase());
      const tag = db.prepare('SELECT id FROM tags WHERE name = ?').get(tagName.toLowerCase());
      if (tag) {
        db.prepare('INSERT OR IGNORE INTO note_tags (note_id, tag_id) VALUES (?, ?)').run(noteId, tag.id);
        tagIds.push(tag.id);
      }
    }

    // Create links to similar notes
    const linkedNotes = [];
    for (const similar of similarNotes) {
      if (similar.similarity > 0.4) {
        db.prepare(`
          INSERT OR IGNORE INTO links (source_id, target_id, link_type, strength, ai_generated)
          VALUES (?, ?, 'related', ?, 1)
        `).run(noteId, similar.id, similar.similarity);
        linkedNotes.push({
          id: similar.id,
          title: similar.title,
          type: similar.type,
          link_type: 'related',
          similarity: similar.similarity
        });
      }
    }

    // Generate and store embedding
    const embeddingText = `${expanded.title}\n${expanded.content}`;
    const embedding = await generateEmbedding(embeddingText);
    if (embedding) {
      db.prepare(`
        INSERT OR REPLACE INTO embeddings (note_id, vector)
        VALUES (?, ?)
      `).run(noteId, JSON.stringify(embedding));
    }

    // Save to Obsidian vault
    const filePath = saveNoteToVault(
      { ...expanded, id: noteId, source_thought: thought },
      expanded.tags || [],
      linkedNotes
    );

    // Update file path in database
    db.prepare('UPDATE notes SET file_path = ? WHERE id = ?').run(filePath, noteId);

    res.json({
      id: noteId,
      title: expanded.title,
      content: expanded.content,
      type: expanded.type,
      tags: expanded.tags || [],
      related_concepts: expanded.related_concepts || [],
      questions: expanded.questions || [],
      linked_notes: linkedNotes,
      file_path: filePath,
      source_thought: thought
    });

  } catch (error) {
    console.error('Capture error:', error);
    res.status(500).json({ error: 'Failed to capture thought', details: error.message });
  }
});

/**
 * GET /api/notes
 * List all notes with optional filtering
 */
router.get('/', (req, res) => {
  const db = req.db;
  const { type, tag, limit = 50, offset = 0 } = req.query;

  let query = `
    SELECT n.*, GROUP_CONCAT(DISTINCT t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
  `;
  const params = [];
  const conditions = [];

  if (type) {
    conditions.push('n.type = ?');
    params.push(type);
  }

  if (tag) {
    conditions.push('t.name = ?');
    params.push(tag.toLowerCase());
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' GROUP BY n.id ORDER BY n.created_at DESC LIMIT ? OFFSET ?';
  params.push(parseInt(limit), parseInt(offset));

  const notes = db.prepare(query).all(...params).map(n => ({
    ...n,
    tags: n.tags ? n.tags.split(',') : []
  }));

  const total = db.prepare('SELECT COUNT(*) as count FROM notes').get().count;

  res.json({ notes, total });
});

/**
 * GET /api/notes/:id
 * Get a single note with its links and tags
 */
router.get('/:id', (req, res) => {
  const db = req.db;
  const { id } = req.params;

  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(id);
  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }

  // Get tags
  const tags = db.prepare(`
    SELECT t.name FROM tags t
    JOIN note_tags nt ON nt.tag_id = t.id
    WHERE nt.note_id = ?
  `).all(id).map(t => t.name);

  // Get linked notes
  const links = db.prepare(`
    SELECT n.id, n.title, n.type, l.link_type, l.strength
    FROM links l
    JOIN notes n ON (n.id = l.target_id AND l.source_id = ?) OR (n.id = l.source_id AND l.target_id = ?)
    ORDER BY l.strength DESC
  `).all(id, id);

  res.json({ ...note, tags, links });
});

/**
 * DELETE /api/notes/:id
 */
router.delete('/:id', (req, res) => {
  const db = req.db;
  const { id } = req.params;

  db.prepare('DELETE FROM notes WHERE id = ?').run(id);
  res.json({ success: true });
});

/**
 * GET /api/notes/tags/all
 * Get all tags with counts
 */
router.get('/tags/all', (req, res) => {
  const db = req.db;
  const tags = db.prepare(`
    SELECT t.name, t.color, COUNT(nt.note_id) as count
    FROM tags t
    LEFT JOIN note_tags nt ON nt.tag_id = t.id
    GROUP BY t.id
    ORDER BY count DESC
  `).all();

  res.json(tags);
});

export default router;
