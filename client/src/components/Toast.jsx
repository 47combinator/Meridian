import { useEffect, useState } from 'react';

export default function Toast({ message, type = 'success' }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={`toast ${type} ${visible ? 'visible' : ''}`}>
      {type === 'success' ? '✦' : '✕'} {message}
    </div>
  );
}
