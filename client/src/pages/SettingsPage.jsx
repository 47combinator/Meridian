import { useState, useEffect } from 'react';
import { getStats, getUnsyncedNotes, noteToMarkdown, markSynced } from '../services/db';
import { VAULT_CONTEXT } from '../services/vault-context';
import { getCloudUrl, setCloudUrl, getGroqKey, setGroqKey } from '../services/ai';

export default function SettingsPage({ showToast }) {
  const [stats, setStats] = useState(null);
  const [unsyncedNotes, setUnsyncedNotes] = useState([]);
  const [showExport, setShowExport] = useState(false);
  const [cloudUrl, setCloudUrlState] = useState(getCloudUrl());
  const [cloudStatus, setCloudStatus] = useState(null);
  const [apiKey, setApiKeyState] = useState(getGroqKey());

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    const s = await getStats();
    setStats(s);
    const unsynced = await getUnsyncedNotes();
    setUnsyncedNotes(unsynced);
  };

  const exportAll = async () => {
    const notes = await getUnsyncedNotes();
    if (notes.length === 0) {
      showToast('All notes already synced', 'success');
      return;
    }

    // Generate downloadable zip-like bundle (individual markdown files)
    for (const note of notes) {
      const md = noteToMarkdown(note);
      const blob = new Blob([md], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${note.title.replace(/[<>:"/\\|?*]/g, '').substring(0, 80)}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    await markSynced(notes.map(n => n.id));
    showToast(`${notes.length} note${notes.length > 1 ? 's' : ''} exported`);
    loadStats();
  };

  const exportSingle = async (note) => {
    const md = noteToMarkdown(note);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[<>:"/\\|?*]/g, '').substring(0, 80)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    await markSynced([note.id]);
    showToast(`"${note.title}" exported`);
    loadStats();
  };

  return (
    <div className="settings-page">
      <h1 className="page-title" style={{ marginBottom: 'var(--space-lg)' }}>Settings</h1>

      {/* Cloud Server */}
      <div className="settings-group">
        <div className="settings-group-title">Cloud Server</div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', lineHeight: 1.6 }}>
          Connect to your Meridian cloud server for automatic vault sync.
        </p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            placeholder="https://your-server.onrender.com"
            value={cloudUrl}
            onChange={(e) => setCloudUrlState(e.target.value)}
            style={{ flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '10px 14px', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: '12px', outline: 'none' }}
          />
          <button className="capture-btn" style={{ fontSize: '12px', padding: '10px 16px' }} onClick={async () => {
            setCloudUrl(cloudUrl);
            try {
              const res = await fetch(`${cloudUrl}/api/health`);
              const data = await res.json();
              setCloudStatus(data);
              showToast(`Connected! ${data.notes} notes on server`);
            } catch (e) {
              setCloudStatus(null);
              showToast('Could not reach server', 'error');
            }
          }}>Connect</button>
        </div>
        {cloudStatus && (
          <div style={{ marginTop: 'var(--space-sm)', fontSize: '12px', color: 'var(--success)' }}>
            ✓ Connected — {cloudStatus.notes} notes, {cloudStatus.unsynced} unsynced
          </div>
        )}
      </div>

      {/* API Key */}
      <div className="settings-group">
        <div className="settings-group-title">AI Engine</div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', lineHeight: 1.6 }}>
          Groq API key for AI thought expansion. Get one free at <a href="https://console.groq.com" target="_blank" rel="noopener" style={{ color: 'var(--text-primary)' }}>console.groq.com</a>
        </p>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="password"
            placeholder="gsk_..."
            value={apiKey}
            onChange={(e) => setApiKeyState(e.target.value)}
            style={{ flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '10px 14px', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: '12px', outline: 'none' }}
          />
          <button className="capture-btn" style={{ fontSize: '12px', padding: '10px 16px' }} onClick={() => {
            setGroqKey(apiKey);
            showToast(apiKey ? 'API key saved' : 'API key cleared');
          }}>Save</button>
        </div>
        {apiKey && <div style={{ marginTop: 'var(--space-sm)', fontSize: '12px', color: 'var(--success)' }}>✓ Key configured</div>}
      </div>

      {/* Sync Section */}
      <div className="settings-group">
        <div className="settings-group-title">Vault Sync</div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', lineHeight: 1.6 }}>
          Export unsynced notes as Obsidian-compatible markdown files. Drop them into your <code style={{ background: 'var(--bg-elevated)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>D:\saoirse</code> vault.
        </p>
        {stats && (
          <div style={{ display: 'flex', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
            <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-sm)', flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 700 }}>{stats.total}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Total notes</div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-sm)', flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 700, color: stats.unsynced > 0 ? 'var(--warning)' : 'var(--success)' }}>{stats.unsynced}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Unsynced</div>
            </div>
            <div style={{ background: 'var(--bg-elevated)', padding: '12px 16px', borderRadius: 'var(--radius-sm)', flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 700 }}>{stats.tags}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Tags</div>
            </div>
          </div>
        )}
        <button className="capture-btn" onClick={exportAll} style={{ fontSize: '13px', padding: '10px 20px', width: '100%', justifyContent: 'center' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Export unsynced to Obsidian
        </button>

        {unsyncedNotes.length > 0 && (
          <div style={{ marginTop: 'var(--space-md)' }}>
            <button
              className="capture-btn-secondary"
              onClick={() => setShowExport(!showExport)}
              style={{ fontSize: '12px', width: '100%', textAlign: 'center' }}
            >
              {showExport ? 'Hide' : 'Show'} individual notes ({unsyncedNotes.length})
            </button>
            {showExport && (
              <div style={{ marginTop: 'var(--space-sm)' }}>
                {unsyncedNotes.map(note => (
                  <div key={note.id} className="linked-note-item" onClick={() => exportSingle(note)} style={{ marginBottom: '4px' }}>
                    <span style={{ flex: 1 }}>{note.title}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>↓ export</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Vault Info */}
      <div className="settings-group">
        <div className="settings-group-title">Connected Vault</div>
        <p style={{ fontSize: '14px', color: 'var(--text-primary)', marginBottom: 'var(--space-sm)' }}>
          <strong>🧠 {VAULT_CONTEXT.name}</strong> — {VAULT_CONTEXT.mocs.length} Maps of Content
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: 'var(--space-sm)' }}>
          {VAULT_CONTEXT.mocs.map(m => (
            <span key={m.name} className="note-card-tag" style={{ fontSize: '10px' }}>
              {m.emoji} {m.name.replace(' MOC', '')}
            </span>
          ))}
        </div>
      </div>

      {/* About */}
      <div className="settings-group">
        <div className="settings-group-title">About</div>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Meridian</strong> works entirely on your device. Notes are stored locally and synced to Obsidian via export. AI powered by Groq (Llama 3.3 70B).
        </p>
      </div>
    </div>
  );
}
