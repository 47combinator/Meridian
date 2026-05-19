import { useState, useEffect } from 'react';
import { getNote } from '../services/db';
import { formatDate } from '../utils/format';
import { renderMarkdown } from '../utils/markdown';

export default function NoteDetail({ noteId, goBack, openNote }) {
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!noteId) return;
    setLoading(true);
    getNote(noteId).then(setNote).catch(console.error).finally(() => setLoading(false));
  }, [noteId]);

  if (loading) return <div className="note-detail"><div className="processing-text" style={{ textAlign: 'center', padding: '60px 0' }}>Loading...</div></div>;
  if (!note) return <div className="note-detail"><button className="note-detail-back" onClick={goBack}>← Back</button><div className="empty-state"><p>Note not found</p></div></div>;

  return (
    <div className="note-detail">
      <button className="note-detail-back" onClick={goBack} id="back-btn">← Back to notes</button>

      <div className="note-detail-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <span className={`note-card-type ${note.type}`}>{note.type}</span>
          {note.suggested_moc && (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>→ [[{note.suggested_moc}]]</span>
          )}
          {!note.synced && (
            <span style={{ fontSize: '10px', color: 'var(--warning)', fontWeight: 600 }}>● Not synced to vault</span>
          )}
        </div>
        <h1 className="note-detail-title">{note.title}</h1>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{formatDate(note.created_at)}</span>
        {note.suggested_folder && (
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            📁 {note.suggested_folder}
          </div>
        )}
      </div>

      {note.source_thought && (
        <div className="note-detail-source">💭 Original thought: "{note.source_thought}"</div>
      )}

      {note.tags && note.tags.length > 0 && (
        <div className="note-detail-tags">
          {note.tags.map(tag => <span key={tag} className="note-card-tag">#{tag}</span>)}
        </div>
      )}

      <div className="note-detail-content" dangerouslySetInnerHTML={{ __html: renderMarkdown(note.content) }} />

      {note.related_existing_notes && note.related_existing_notes.length > 0 && (
        <div className="linked-notes">
          <div className="linked-notes-title">Vault Connections</div>
          {note.related_existing_notes.map(name => (
            <div key={name} className="linked-note-item">
              <span style={{ color: 'var(--text-accent)' }}>[[{name}]]</span>
            </div>
          ))}
        </div>
      )}

      {note.questions && note.questions.length > 0 && (
        <div className="linked-notes" style={{ marginTop: 'var(--space-md)' }}>
          <div className="linked-notes-title">Questions to Explore</div>
          {note.questions.map((q, i) => (
            <div key={i} className="linked-note-item" style={{ cursor: 'default' }}>
              <span style={{ color: 'var(--text-secondary)' }}>❓ {q}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
