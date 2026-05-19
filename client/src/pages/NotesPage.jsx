import { useState, useEffect } from 'react';
import { getAllNotes } from '../services/db';
import { formatDate } from '../utils/format';

const TYPES = ['all', 'fleeting', 'permanent', 'literature'];

export default function NotesPage({ openNote }) {
  const [notes, setNotes] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadNotes(); }, [filter]);

  const loadNotes = async () => {
    setLoading(true);
    try {
      const type = filter === 'all' ? null : filter;
      const data = await getAllNotes(type);
      setNotes(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const getPreview = (content) => {
    return content.replace(/#{1,3}\s/g, '').replace(/\*\*/g, '').replace(/[-*]\s/g, '').substring(0, 120);
  };

  return (
    <div className="notes-page">
      <div className="page-header">
        <h1 className="page-title">Notes</h1>
        <span className="page-count">{notes.length} total</span>
      </div>

      <div className="filter-chips">
        {TYPES.map(type => (
          <button key={type} className={`filter-chip ${filter === type ? 'active' : ''}`} onClick={() => setFilter(type)}>
            {type.charAt(0).toUpperCase() + type.slice(1)}
          </button>
        ))}
      </div>

      {!loading && notes.length === 0 && (
        <div className="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <p>No notes yet. Capture your first thought to get started.</p>
        </div>
      )}

      {notes.map((note, i) => (
        <div key={note.id} className="note-card" style={{ animationDelay: `${i * 50}ms` }} onClick={() => openNote(note.id)}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <span className={`note-card-type ${note.type}`}>{note.type}</span>
            {note.suggested_moc && (
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                → {note.suggested_moc}
              </span>
            )}
            {!note.synced && (
              <span style={{ fontSize: '9px', color: 'var(--warning)', marginLeft: 'auto', fontWeight: 600 }}>● unsynced</span>
            )}
          </div>
          <div className="note-card-title">{note.title}</div>
          <div className="note-card-preview">{getPreview(note.content)}</div>
          <div className="note-card-meta">
            {(note.tags || []).slice(0, 3).map(tag => (
              <span key={tag} className="note-card-tag">#{tag}</span>
            ))}
            <span className="note-card-date">{formatDate(note.created_at)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
