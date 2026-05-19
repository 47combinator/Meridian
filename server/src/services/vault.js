import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Point directly to the user's Obsidian vault
const VAULT_PATH = 'D:\\saoirse';

// Meridian notes go into 0 Inbox/Meridian (fits the PARA capture workflow)
const MERIDIAN_DIR = '0 Inbox/Meridian';

export function initVault() {
  // Create Meridian subdirectories inside the existing vault
  const subdirs = ['thoughts', 'notes', 'concepts', 'questions', 'observations', 'inspirations'];
  for (const dir of subdirs) {
    mkdirSync(join(VAULT_PATH, MERIDIAN_DIR, dir), { recursive: true });
  }
  console.log('  ✓ Vault connected:', VAULT_PATH);
  console.log('  ✓ Notes saved to:', join(VAULT_PATH, MERIDIAN_DIR));
}

/**
 * Save a note as an Obsidian-compatible markdown file
 */
export function saveNoteToVault(note, tags = [], links = []) {
  const typeDir = getTypeDirName(note.type);
  const dir = join(VAULT_PATH, MERIDIAN_DIR, typeDir);
  mkdirSync(dir, { recursive: true });

  const filename = sanitizeFilename(note.title) + '.md';
  const filepath = join(MERIDIAN_DIR, typeDir, filename);
  const fullPath = join(VAULT_PATH, filepath);

  // Build frontmatter
  const frontmatter = {
    id: note.id,
    title: note.title,
    type: note.type,
    tags: tags,
    created: note.created_at || new Date().toISOString(),
    updated: new Date().toISOString(),
    source_thought: note.source_thought || null
  };

  // Build markdown content
  let markdown = '---\n';
  markdown += Object.entries(frontmatter)
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        if (value.length === 0) return `${key}: []`;
        return `${key}:\n${value.map(v => `  - ${v}`).join('\n')}`;
      }
      if (value === null) return `${key}: ~`;
      return `${key}: "${value}"`;
    })
    .join('\n');
  markdown += '\n---\n\n';
  markdown += note.content;

  // Append backlinks section if there are links
  if (links.length > 0) {
    markdown += '\n\n---\n\n## Connected Ideas\n\n';
    for (const link of links) {
      const linkFilename = sanitizeFilename(link.title);
      const linkDir = getTypeDirName(link.type || 'notes');
      markdown += `- [[${MERIDIAN_DIR}/${linkDir}/${linkFilename}|${link.title}]] *(${link.link_type || 'related'})*\n`;
    }
  }

  writeFileSync(fullPath, markdown, 'utf-8');
  return filepath;
}

function getTypeDirName(type) {
  const map = {
    thought: 'thoughts',
    note: 'notes',
    concept: 'concepts',
    question: 'questions',
    observation: 'observations',
    inspiration: 'inspirations'
  };
  return map[type] || 'notes';
}

function sanitizeFilename(title) {
  return title
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 100);
}

export function getVaultPath() {
  return VAULT_PATH;
}
