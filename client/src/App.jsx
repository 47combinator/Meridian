import { useState, useCallback } from 'react';
import CapturePage from './pages/CapturePage';
import NotesPage from './pages/NotesPage';
import NoteDetail from './pages/NoteDetail';
import SearchPage from './pages/SearchPage';
import GraphPage from './pages/GraphPage';
import SettingsPage from './pages/SettingsPage';
import Navigation from './components/Navigation';
import Toast from './components/Toast';

export default function App() {
  const [page, setPage] = useState('capture');
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const openNote = useCallback((id) => {
    setSelectedNoteId(id);
    setPage('detail');
  }, []);

  const goBack = useCallback(() => {
    setPage('notes');
    setSelectedNoteId(null);
  }, []);

  const renderPage = () => {
    switch (page) {
      case 'capture':
        return <CapturePage showToast={showToast} openNote={openNote} />;
      case 'notes':
        return <NotesPage openNote={openNote} />;
      case 'detail':
        return <NoteDetail noteId={selectedNoteId} goBack={goBack} openNote={openNote} />;
      case 'search':
        return <SearchPage openNote={openNote} />;
      case 'graph':
        return <GraphPage openNote={openNote} />;
      case 'settings':
        return <SettingsPage showToast={showToast} />;
      default:
        return <CapturePage showToast={showToast} openNote={openNote} />;
    }
  };

  return (
    <div className="app">
      <div className="app-content">
        {renderPage()}
      </div>
      <Navigation current={page} onChange={setPage} />
      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}
