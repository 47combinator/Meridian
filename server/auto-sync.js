/**
 * Meridian Auto-Sync Agent
 * Runs on your laptop. Polls the cloud server for new notes,
 * writes them to the Obsidian vault, and auto-connects them
 * to existing MOCs and notes.
 * 
 * Usage: node server/auto-sync.js
 * 
 * It runs continuously, checking every 30 seconds for new notes.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'fs';
import { join, basename } from 'path';

// ─── CONFIG ───
const CLOUD_URL = process.env.CLOUD_URL || 'http://localhost:3001';
const VAULT_PATH = 'D:\\saoirse';
const MERIDIAN_DIR = '0 Inbox/Meridian';
const SYNC_INTERVAL = 30000; // 30 seconds

// MOC mappings — which keywords map to which MOC files
const MOC_MAP = {
  'AI Research MOC': { file: 'Maps/AI Research MOC.md', keywords: ['ai', 'machine-learning', 'ml', 'neural', 'llm', 'rlhf', 'ethics', 'alignment', 'nlp', 'deep-learning', 'transformer'] },
  'Programming MOC': { file: 'Maps/Programming MOC.md', keywords: ['programming', 'code', 'python', 'javascript', 'c-language', 'algorithm', 'data-structure', 'github', 'software'] },
  'Philosophy MOC': { file: 'Maps/Philosophy MOC.md', keywords: ['philosophy', 'ethics', 'morality', 'consciousness', 'kant', 'aristotle', 'virtue', 'utilitarian'] },
  'CS50 MOC': { file: 'Maps/CS50 MOC.md', keywords: ['cs50', 'harvard', 'arrays', 'pointers', 'memory'] },
  'Maths MOC': { file: 'Maps/Maths MOC.md', keywords: ['math', 'linear-algebra', 'calculus', 'statistics', 'probability'] },
  'Electronics MOC': { file: 'Maps/Electronics MOC.md', keywords: ['electronics', 'circuit', 'op-amp', 'arduino', 'hardware', 'sensor'] },
  'Physics MOC': { file: 'Maps/Physics MOC.md', keywords: ['physics', 'quantum', 'mechanics', 'relativity', 'thermodynamics'] },
  'Quantum Computing MOC': { file: 'Maps/Quantum Computing MOC.md', keywords: ['quantum-computing', 'qubit', 'quantum-gate', 'superposition'] },
  'Fiction MOC': { file: 'Maps/Fiction MOC.md', keywords: ['fiction', 'story', 'worldbuilding', 'character', 'narrative', 'writing'] },
  'Career MOC': { file: 'Maps/Career MOC.md', keywords: ['career', 'internship', 'resume', 'interview', 'job'] },
  'F1 MOC': { file: 'Maps/F1 MOC.md', keywords: ['f1', 'formula-1', 'racing', 'motorsport'] },
  'Books MOC': { file: 'Maps/Books MOC.md', keywords: ['book', 'reading', 'literature', 'author'] },
  'Movies MOC': { file: 'Maps/Movies MOC.md', keywords: ['movie', 'film', 'cinema', 'director'] },
  'Music MOC': { file: 'Maps/Music MOC.md', keywords: ['music', 'song', 'album', 'artist', 'genre'] },
  'Games MOC': { file: 'Maps/Games MOC.md', keywords: ['game', 'gaming', 'rpg', 'indie'] },
};

// ─── HELPERS ───

function sanitize(title) {
  return title.replace(/[<>:"/\\|?*]/g, '').replace(/\s+/g, ' ').trim().substring(0, 100);
}

function getTypeDir(type) {
  return { fleeting: 'thoughts', permanent: 'notes', literature: 'notes' }[type] || 'thoughts';
}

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

/**
 * Find which MOCs this note should be linked to, based on tags and content
 */
function findRelevantMOCs(note) {
  const relevant = [];
  const text = `${note.title} ${note.content} ${(note.tags || []).join(' ')}`.toLowerCase();
  
  // First check if AI suggested a MOC
  if (note.suggested_moc) {
    const suggested = Object.keys(MOC_MAP).find(k => k === note.suggested_moc);
    if (suggested) relevant.push(suggested);
  }

  // Then check keyword matches
  for (const [mocName, { keywords }] of Object.entries(MOC_MAP)) {
    if (relevant.includes(mocName)) continue;
    const matches = keywords.filter(kw => text.includes(kw));
    if (matches.length >= 2) relevant.push(mocName); // Need at least 2 keyword matches
  }

  return relevant;
}

/**
 * Add a backlink to an existing MOC file
 */
function addToMOC(mocName, noteTitle, noteType) {
  const mocInfo = MOC_MAP[mocName];
  if (!mocInfo) return false;

  const mocPath = join(VAULT_PATH, mocInfo.file);
  if (!existsSync(mocPath)) return false;

  let content = readFileSync(mocPath, 'utf-8');
  const linkText = `[[${MERIDIAN_DIR}/${getTypeDir(noteType)}/${sanitize(noteTitle)}|${noteTitle}]]`;

  // Check if already linked
  if (content.includes(sanitize(noteTitle))) return false;

  // Find a good place to insert — look for "## Key Ideas" or "## Ideas to Explore" or add at end
  const sections = ['## Ideas to Explore', '## Key Ideas', '## Notes', '## Connected To', '## Related'];
  let inserted = false;

  for (const section of sections) {
    const idx = content.indexOf(section);
    if (idx !== -1) {
      // Find the end of the section header line
      const lineEnd = content.indexOf('\n', idx);
      // Insert after the section header
      const before = content.substring(0, lineEnd + 1);
      const after = content.substring(lineEnd + 1);
      content = before + `- ${linkText} *(via Meridian)*\n` + after;
      inserted = true;
      break;
    }
  }

  if (!inserted) {
    // Append before "## Related Maps" if it exists, else at end
    const relatedIdx = content.indexOf('## Related Maps');
    if (relatedIdx !== -1) {
      content = content.substring(0, relatedIdx) + `## From Meridian\n- ${linkText}\n\n` + content.substring(relatedIdx);
    } else {
      content += `\n\n## From Meridian\n- ${linkText}\n`;
    }
  }

  writeFileSync(mocPath, content, 'utf-8');
  return true;
}

/**
 * Scan vault for existing notes that the new note references
 * and add backlinks to those notes
 */
function addBacklinksToExistingNotes(note) {
  const relatedNotes = note.related_existing_notes || [];
  let linked = 0;

  for (const existingNoteName of relatedNotes) {
    // Search vault for this note
    const found = findFileInVault(existingNoteName);
    if (!found) continue;

    let content = readFileSync(found, 'utf-8');
    const newNoteLink = `[[${MERIDIAN_DIR}/${getTypeDir(note.type)}/${sanitize(note.title)}|${note.title}]]`;

    if (content.includes(sanitize(note.title))) continue;

    // Add backlink in "Connected To" section or at end
    const connectedIdx = content.indexOf('## Connected To');
    if (connectedIdx !== -1) {
      const lineEnd = content.indexOf('\n', connectedIdx);
      content = content.substring(0, lineEnd + 1) + `- ${newNoteLink} *(auto-linked by Meridian)*\n` + content.substring(lineEnd + 1);
    } else {
      content += `\n\n## Connected To\n- ${newNoteLink} *(auto-linked by Meridian)*\n`;
    }

    writeFileSync(found, content, 'utf-8');
    linked++;
  }

  return linked;
}

/**
 * Recursively search vault for a note by name
 */
function findFileInVault(name) {
  const searchDirs = ['2 Areas', '3 Resources', '1 Projects', '0 Inbox', 'Maps'];
  const sanitized = sanitize(name);

  for (const dir of searchDirs) {
    const fullDir = join(VAULT_PATH, dir);
    if (!existsSync(fullDir)) continue;
    const found = searchDir(fullDir, sanitized);
    if (found) return found;
  }
  return null;
}

function searchDir(dir, name) {
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        const found = searchDir(full, name);
        if (found) return found;
      } else if (entry.name.endsWith('.md')) {
        const baseName = basename(entry.name, '.md');
        if (baseName.toLowerCase() === name.toLowerCase()) return full;
      }
    }
  } catch (e) { /* ignore permission errors */ }
  return null;
}

// ─── MAIN SYNC LOOP ───

async function syncOnce() {
  try {
    const res = await fetch(`${CLOUD_URL}/api/notes?synced=false`);
    if (!res.ok) throw new Error(`Server responded ${res.status}`);
    
    const data = await res.json();
    const unsynced = data.notes;

    if (unsynced.length === 0) return 0;

    console.log(`\n  📥 Found ${unsynced.length} unsynced note(s)`);
    const syncedIds = [];

    for (const note of unsynced) {
      // 1. Write markdown file to vault
      const typeDir = getTypeDir(note.type);
      const dir = join(VAULT_PATH, MERIDIAN_DIR, typeDir);
      mkdirSync(dir, { recursive: true });

      const filename = sanitize(note.title) + '.md';
      const fullPath = join(dir, filename);
      const md = noteToMarkdown(note);
      writeFileSync(fullPath, md, 'utf-8');
      console.log(`  ✓ Saved: ${MERIDIAN_DIR}/${typeDir}/${filename}`);

      // 2. Auto-connect to relevant MOCs
      const mocs = findRelevantMOCs(note);
      for (const mocName of mocs) {
        const added = addToMOC(mocName, note.title, note.type);
        if (added) console.log(`    ↳ Linked to ${mocName}`);
      }

      // 3. Add backlinks to existing vault notes
      const backlinks = addBacklinksToExistingNotes(note);
      if (backlinks > 0) console.log(`    ↳ Added ${backlinks} backlink(s) to existing notes`);

      syncedIds.push(note.id);
    }

    // 4. Mark all as synced on the cloud server
    if (syncedIds.length > 0) {
      await fetch(`${CLOUD_URL}/api/notes/mark-synced`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: syncedIds })
      });
      console.log(`  ✦ Synced ${syncedIds.length} note(s) to vault\n`);
    }

    return syncedIds.length;
  } catch (err) {
    if (err.message.includes('fetch failed') || err.message.includes('ECONNREFUSED')) {
      // Server not reachable — silent
      return -1;
    }
    console.error(`  ✕ Sync error: ${err.message}`);
    return -1;
  }
}

async function main() {
  console.log(`\n  ✦ Meridian Auto-Sync Agent`);
  console.log(`  ✓ Vault: ${VAULT_PATH}`);
  console.log(`  ✓ Cloud: ${CLOUD_URL}`);
  console.log(`  ✓ Polling every ${SYNC_INTERVAL / 1000}s\n`);

  // Run immediately
  const initial = await syncOnce();
  if (initial === -1) {
    console.log(`  ⚠ Cloud server not reachable. Will keep trying...\n`);
  }

  // Then poll
  setInterval(async () => {
    const count = await syncOnce();
    if (count > 0) {
      console.log(`  [${new Date().toLocaleTimeString()}] Synced ${count} notes`);
    }
  }, SYNC_INTERVAL);
}

main();
