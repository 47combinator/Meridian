/**
 * Meridian Vault Sync Script
 * Run this on your laptop to pull notes from the Meridian server
 * and write them to your Obsidian vault.
 * 
 * Usage: node sync-to-vault.js
 * 
 * This also starts a tiny sync server that the phone app can push to
 * when your laptop is on the same network.
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import express from 'express';
import cors from 'cors';

const VAULT_PATH = 'D:\\saoirse';
const MERIDIAN_DIR = '0 Inbox/Meridian';
const SYNC_PORT = 3002;

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

function noteToMarkdown(note) {
  let md = '---\n';
  md += `created: ${(note.created_at || new Date().toISOString()).split('T')[0]}\n`;
  md += `type: ${note.type || 'fleeting'}\n`;
  md += `status: inbox\n`;
  const tags = note.tags || [];
  if (tags.length > 0) {
    md += `tags:\n${tags.map(t => `  - ${t}`).join('\n')}\n`;
  } else {
    md += 'tags: []\n';
  }
  if (note.source_thought) md += `source_thought: "${note.source_thought}"\n`;
  if (note.suggested_moc) md += `moc: "[[${note.suggested_moc}]]"\n`;
  md += '---\n\n';
  md += `# ${note.title}\n\n`;
  md += note.content;
  return md;
}

function getTypeDir(type) {
  const map = { fleeting: 'thoughts', permanent: 'notes', literature: 'notes' };
  return map[type] || 'thoughts';
}

function sanitize(title) {
  return title.replace(/[<>:"/\\|?*]/g, '').replace(/\s+/g, ' ').trim().substring(0, 100);
}

function saveNote(note) {
  const typeDir = getTypeDir(note.type);
  const dir = join(VAULT_PATH, MERIDIAN_DIR, typeDir);
  mkdirSync(dir, { recursive: true });

  const filename = sanitize(note.title) + '.md';
  const fullPath = join(dir, filename);
  const md = noteToMarkdown(note);

  writeFileSync(fullPath, md, 'utf-8');
  console.log(`  ✓ Saved: ${MERIDIAN_DIR}/${typeDir}/${filename}`);
  return fullPath;
}

// Endpoint: receive notes from phone app
app.post('/sync', (req, res) => {
  try {
    const { notes } = req.body;
    if (!notes || !Array.isArray(notes)) {
      return res.status(400).json({ error: 'Expected { notes: [...] }' });
    }

    const saved = [];
    for (const note of notes) {
      try {
        const path = saveNote(note);
        saved.push({ id: note.id, path, status: 'ok' });
      } catch (err) {
        saved.push({ id: note.id, status: 'error', error: err.message });
      }
    }

    console.log(`\n  ✦ Synced ${saved.filter(s => s.status === 'ok').length}/${notes.length} notes\n`);
    res.json({ synced: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', vault: VAULT_PATH, timestamp: new Date().toISOString() });
});

app.listen(SYNC_PORT, '0.0.0.0', () => {
  console.log(`\n  ✦ Meridian Sync Server`);
  console.log(`  ✓ Vault: ${VAULT_PATH}`);
  console.log(`  ✓ Listening on port ${SYNC_PORT}`);
  console.log(`  ✓ Phone can sync to: http://<your-laptop-ip>:${SYNC_PORT}/sync\n`);
});
