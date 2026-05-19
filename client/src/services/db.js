/**
 * IndexedDB-based storage — works entirely in the browser, persists across sessions.
 * No server needed. Data lives on the device.
 */

const DB_NAME = 'meridian';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('notes')) {
        const store = db.createObjectStore('notes', { keyPath: 'id' });
        store.createIndex('type', 'type');
        store.createIndex('created_at', 'created_at');
        store.createIndex('synced', 'synced');
      }
    };

    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

/**
 * Save a note to IndexedDB
 */
export async function saveNote(noteData) {
  const db = await openDB();
  const note = {
    id: generateId(),
    title: noteData.title,
    content: noteData.content,
    type: noteData.type || 'fleeting',
    source_thought: noteData.source_thought || '',
    tags: noteData.tags || [],
    suggested_moc: noteData.suggested_moc || null,
    suggested_folder: noteData.suggested_folder || '0 Inbox',
    related_existing_notes: noteData.related_existing_notes || [],
    questions: noteData.questions || [],
    created_at: new Date().toISOString(),
    synced: false, // Not yet synced to Obsidian vault on laptop
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').add(note);
    tx.oncomplete = () => resolve(note);
    tx.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Get all notes, newest first
 */
export async function getAllNotes(type = null) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('notes', 'readonly');
    const store = tx.objectStore('notes');
    const request = store.getAll();

    request.onsuccess = () => {
      let notes = request.result;
      if (type) notes = notes.filter(n => n.type === type);
      notes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      resolve(notes);
    };
    request.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Get a single note by ID
 */
export async function getNote(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('notes', 'readonly');
    const request = tx.objectStore('notes').get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Delete a note
 */
export async function deleteNote(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('notes', 'readwrite');
    tx.objectStore('notes').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Search notes by text
 */
export async function searchNotes(query) {
  const notes = await getAllNotes();
  const q = query.toLowerCase();
  return notes.filter(n =>
    n.title.toLowerCase().includes(q) ||
    n.content.toLowerCase().includes(q) ||
    n.source_thought.toLowerCase().includes(q) ||
    n.tags.some(t => t.includes(q))
  );
}

/**
 * Get all unsynced notes (for vault sync when laptop is available)
 */
export async function getUnsyncedNotes() {
  const notes = await getAllNotes();
  return notes.filter(n => !n.synced);
}

/**
 * Mark notes as synced
 */
export async function markSynced(ids) {
  const db = await openDB();
  const tx = db.transaction('notes', 'readwrite');
  const store = tx.objectStore('notes');

  for (const id of ids) {
    const request = store.get(id);
    request.onsuccess = () => {
      const note = request.result;
      if (note) {
        note.synced = true;
        store.put(note);
      }
    };
  }

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => reject(e.target.error);
  });
}

/**
 * Get stats
 */
export async function getStats() {
  const notes = await getAllNotes();
  const unsynced = notes.filter(n => !n.synced).length;
  const tags = new Set();
  notes.forEach(n => n.tags.forEach(t => tags.add(t)));

  return {
    total: notes.length,
    unsynced,
    tags: tags.size,
    types: {
      fleeting: notes.filter(n => n.type === 'fleeting').length,
      permanent: notes.filter(n => n.type === 'permanent').length,
      literature: notes.filter(n => n.type === 'literature').length,
    }
  };
}

/**
 * Generate markdown for a note (Obsidian-compatible)
 */
export function noteToMarkdown(note) {
  let md = '---\n';
  md += `created: ${note.created_at.split('T')[0]}\n`;
  md += `type: ${note.type}\n`;
  md += `status: inbox\n`;
  if (note.tags.length > 0) {
    md += `tags:\n${note.tags.map(t => `  - ${t}`).join('\n')}\n`;
  } else {
    md += 'tags: []\n';
  }
  if (note.source_thought) {
    md += `source_thought: "${note.source_thought}"\n`;
  }
  if (note.suggested_moc) {
    md += `moc: "[[${note.suggested_moc}]]"\n`;
  }
  md += '---\n\n';
  md += `# ${note.title}\n\n`;
  md += note.content;
  return md;
}
