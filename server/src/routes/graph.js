import { Router } from 'express';

const router = Router();

/**
 * GET /api/graph
 * Return the full knowledge graph (nodes + edges) for visualization
 */
router.get('/', (req, res) => {
  const db = req.db;

  // Get all notes as nodes
  const notes = db.prepare(`
    SELECT n.id, n.title, n.type, n.created_at, n.source_thought,
           GROUP_CONCAT(DISTINCT t.name) as tags
    FROM notes n
    LEFT JOIN note_tags nt ON n.id = nt.note_id
    LEFT JOIN tags t ON nt.tag_id = t.id
    GROUP BY n.id
    ORDER BY n.created_at DESC
  `).all();

  const nodes = notes.map(n => ({
    id: n.id,
    title: n.title,
    type: n.type,
    tags: n.tags ? n.tags.split(',') : [],
    created_at: n.created_at,
    source_thought: n.source_thought
  }));

  // Get all links as edges
  const edges = db.prepare(`
    SELECT source_id as source, target_id as target, link_type, strength
    FROM links
  `).all();

  res.json({ nodes, edges });
});

/**
 * GET /api/graph/neighborhood/:id
 * Get the local graph around a specific note
 */
router.get('/neighborhood/:id', (req, res) => {
  const db = req.db;
  const { id } = req.params;
  const { depth = 2 } = req.query;

  // BFS to find neighborhood
  const visited = new Set([id]);
  const queue = [{ id, currentDepth: 0 }];
  const nodeIds = new Set([id]);
  const edgeSet = new Set();

  while (queue.length > 0) {
    const { id: currentId, currentDepth } = queue.shift();
    if (currentDepth >= parseInt(depth)) continue;

    const links = db.prepare(`
      SELECT source_id, target_id, link_type, strength
      FROM links
      WHERE source_id = ? OR target_id = ?
    `).all(currentId, currentId);

    for (const link of links) {
      const neighborId = link.source_id === currentId ? link.target_id : link.source_id;
      nodeIds.add(neighborId);
      edgeSet.add(JSON.stringify({
        source: link.source_id,
        target: link.target_id,
        link_type: link.link_type,
        strength: link.strength
      }));

      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push({ id: neighborId, currentDepth: currentDepth + 1 });
      }
    }
  }

  // Fetch node details
  const nodes = [];
  for (const nodeId of nodeIds) {
    const note = db.prepare(`
      SELECT n.id, n.title, n.type, n.created_at,
             GROUP_CONCAT(DISTINCT t.name) as tags
      FROM notes n
      LEFT JOIN note_tags nt ON n.id = nt.note_id
      LEFT JOIN tags t ON nt.tag_id = t.id
      WHERE n.id = ?
      GROUP BY n.id
    `).get(nodeId);

    if (note) {
      nodes.push({
        id: note.id,
        title: note.title,
        type: note.type,
        tags: note.tags ? note.tags.split(',') : [],
        created_at: note.created_at,
        isFocus: note.id === id
      });
    }
  }

  const edges = Array.from(edgeSet).map(e => JSON.parse(e));

  res.json({ nodes, edges, focusId: id });
});

export default router;
