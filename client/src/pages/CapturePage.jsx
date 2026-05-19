import { useState, useRef, useEffect } from 'react';
import { expandThought, saveToCloud } from '../services/ai';
import { saveNote, getAllNotes } from '../services/db';

export default function CapturePage({ showToast, openNote }) {
  const [thought, setThought] = useState('');
  const [description, setDescription] = useState('');
  const [showDesc, setShowDesc] = useState(false);
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (skipExpansion = false) => {
    if (!thought.trim()) return;
    setProcessing(true);
    try {
      let noteData;
      if (skipExpansion) {
        noteData = {
          title: thought.substring(0, 80),
          content: `## Captured Thought\n\n${thought}${description ? `\n\n### Context\n${description}` : ''}\n\n## Connected To\n- (process manually)`,
          type: 'fleeting',
          tags: ['unprocessed'],
          source_thought: thought,
          suggested_moc: null,
          suggested_folder: '0 Inbox',
          related_existing_notes: [],
          questions: []
        };
      } else {
        const existingNotes = await getAllNotes();
        noteData = await expandThought(thought.trim(), description.trim(), existingNotes.slice(0, 10));
        noteData.source_thought = thought;
      }

      const saved = await saveNote(noteData);
      saveToCloud(noteData); // Fire-and-forget to cloud
      showToast(`"${saved.title}" captured`);
      setThought('');
      setDescription('');
      setShowDesc(false);
      openNote(saved.id);
    } catch (err) {
      showToast(err.message || 'Capture failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const autoResize = (el) => {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  };

  return (
    <div className="capture-page">
      {processing && (
        <div className="processing-overlay">
          <div className="processing-spinner" />
          <div className="processing-text">Expanding your thought...</div>
        </div>
      )}

      <div className="capture-header">
        <div className="capture-logo">meridian</div>
        <div className="capture-subtitle">capture instantly, understand deeply</div>
      </div>

      <div className="capture-form">
        <div className="capture-input-wrapper">
          <textarea
            ref={inputRef}
            className="capture-input"
            placeholder="What's on your mind?"
            value={thought}
            onChange={(e) => { setThought(e.target.value); autoResize(e.target); }}
            onKeyDown={handleKeyDown}
            rows={1}
            id="thought-input"
          />
          {showDesc && (
            <textarea
              className="capture-description"
              placeholder="Add context or details (optional)"
              value={description}
              onChange={(e) => { setDescription(e.target.value); autoResize(e.target); }}
              rows={1}
              id="description-input"
            />
          )}
        </div>

        <div className="capture-actions">
          <button className="capture-btn-secondary" onClick={() => setShowDesc(!showDesc)} type="button">
            {showDesc ? '− Context' : '+ Context'}
          </button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="capture-btn-secondary" onClick={() => handleSubmit(true)} disabled={!thought.trim() || processing} type="button">
              Save raw
            </button>
            <button className="capture-btn" onClick={() => handleSubmit(false)} disabled={!thought.trim() || processing} type="button" id="expand-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              Expand
            </button>
          </div>
        </div>

        <div className="capture-hint">
          <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to expand instantly
        </div>
      </div>
    </div>
  );
}
