import { useState, useCallback, useRef } from 'react';
import { searchNotes } from '../services/db';
import { formatDate } from '../utils/format';

export default function SearchPage({ openNote }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const timerRef = useRef(null);

  const doSearch = useCallback(async (q) => {
    if (!q.trim()) { setResults([]); setSearched(false); return; }
    try {
      const data = await searchNotes(q);
      setResults(data);
      setSearched(true);
    } catch (err) { console.error(err); }
  }, []);

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSearch(val), 200);
  };

  return (
    <div className="search-page">
      <h1 className="page-title" style={{ marginBottom: 'var(--space-lg)' }}>Search</h1>
      <div className="search-bar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input type="text" placeholder="Search your thoughts..." value={query} onChange={handleChange} id="search-input" />
      </div>

      {searched && <div className="search-results-count">{results.length} result{results.length !== 1 ? 's' : ''} for "{query}"</div>}
      {searched && results.length === 0 && <div className="empty-state"><p>No results found.</p></div>}

      {results.map((note, i) => (
        <div key={note.id} className="note-card" style={{ animationDelay: `${i * 40}ms` }} onClick={() => openNote(note.id)}>
          <span className={`note-card-type ${note.type}`}>{note.type}</span>
          <div className="note-card-title">{note.title}</div>
          <div className="note-card-preview">{note.content.replace(/#{1,3}\s/g, '').replace(/\*\*/g, '').substring(0, 100)}</div>
          <div className="note-card-meta">
            {(note.tags || []).slice(0, 3).map(tag => <span key={tag} className="note-card-tag">#{tag}</span>)}
            <span className="note-card-date">{formatDate(note.created_at)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
