import { useState, useEffect, useRef } from 'react';
import { getAllNotes } from '../services/db';

const TYPE_COLORS = {
  fleeting: '#f59e0b',
  permanent: '#10b981',
  literature: '#3b82f6',
};

export default function GraphPage({ openNote }) {
  const [notes, setNotes] = useState([]);
  const [tooltip, setTooltip] = useState(null);
  const svgRef = useRef(null);

  useEffect(() => {
    getAllNotes().then(setNotes).catch(console.error);
  }, []);

  useEffect(() => {
    if (!notes.length || !svgRef.current) return;

    const svg = svgRef.current;
    const width = svg.clientWidth;
    const height = svg.clientHeight;

    // Build edges from shared tags and related_existing_notes
    const edges = [];
    for (let i = 0; i < notes.length; i++) {
      for (let j = i + 1; j < notes.length; j++) {
        const sharedTags = (notes[i].tags || []).filter(t => (notes[j].tags || []).includes(t));
        const sharedMoc = notes[i].suggested_moc && notes[i].suggested_moc === notes[j].suggested_moc;
        if (sharedTags.length > 0 || sharedMoc) {
          edges.push({ source: i, target: j, strength: sharedTags.length + (sharedMoc ? 2 : 0) });
        }
      }
    }

    const nodes = notes.map((n, i) => ({
      ...n, idx: i,
      x: width / 2 + (Math.random() - 0.5) * 300,
      y: height / 2 + (Math.random() - 0.5) * 300,
      vx: 0, vy: 0,
    }));

    let frame = 0;
    let running = true;

    function simulate() {
      if (!running) return;

      nodes.forEach(n => {
        n.vx += (width / 2 - n.x) * 0.001;
        n.vy += (height / 2 - n.y) * 0.001;
      });

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[j].x - nodes[i].x;
          const dy = nodes[j].y - nodes[i].y;
          const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
          const force = 600 / (dist * dist);
          nodes[i].vx -= (dx / dist) * force;
          nodes[i].vy -= (dy / dist) * force;
          nodes[j].vx += (dx / dist) * force;
          nodes[j].vy += (dy / dist) * force;
        }
      }

      edges.forEach(e => {
        const s = nodes[e.source], t = nodes[e.target];
        const dx = t.x - s.x, dy = t.y - s.y;
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1);
        const force = (dist - 100) * 0.004;
        s.vx += (dx / dist) * force;
        s.vy += (dy / dist) * force;
        t.vx -= (dx / dist) * force;
        t.vy -= (dy / dist) * force;
      });

      nodes.forEach(n => {
        n.vx *= 0.85; n.vy *= 0.85;
        n.x += n.vx; n.y += n.vy;
        n.x = Math.max(40, Math.min(width - 40, n.x));
        n.y = Math.max(40, Math.min(height - 40, n.y));
      });

      render();
      frame++;
      if (frame < 250) requestAnimationFrame(simulate);
    }

    function render() {
      let html = '<defs><filter id="glow"><feGaussianBlur stdDeviation="3" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';

      edges.forEach(e => {
        const s = nodes[e.source], t = nodes[e.target];
        html += `<line x1="${s.x}" y1="${s.y}" x2="${t.x}" y2="${t.y}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>`;
      });

      nodes.forEach(n => {
        const color = TYPE_COLORS[n.type] || '#888';
        html += `<circle cx="${n.x}" cy="${n.y}" r="7" fill="${color}" opacity="0.85" filter="url(#glow)" data-id="${n.id}" style="cursor:pointer"/>`;
        html += `<text x="${n.x}" y="${n.y - 13}" text-anchor="middle" fill="#9a9a9a" font-size="9" font-family="Inter,sans-serif">${n.title.substring(0, 18)}${n.title.length > 18 ? '…' : ''}</text>`;
      });

      svg.innerHTML = html;

      svg.querySelectorAll('circle[data-id]').forEach(c => {
        c.addEventListener('click', () => openNote(c.dataset.id));
        c.addEventListener('mouseenter', (e) => {
          const node = nodes.find(n => n.id === c.dataset.id);
          if (node) setTooltip({ x: e.clientX, y: e.clientY - 40, title: node.title, type: node.type, moc: node.suggested_moc });
        });
        c.addEventListener('mouseleave', () => setTooltip(null));
      });
    }

    simulate();
    return () => { running = false; };
  }, [notes, openNote]);

  if (notes.length === 0) {
    return (
      <div className="graph-page">
        <div className="graph-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="6" cy="6" r="3" /><circle cx="18" cy="18" r="3" /><circle cx="18" cy="6" r="3" />
            <line x1="8.5" y1="7.5" x2="15.5" y2="16.5" /><line x1="15.5" y1="7.5" x2="8.5" y2="16.5" />
          </svg>
          <p>Your knowledge graph will grow as you capture thoughts.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="graph-page">
      <div className="graph-container">
        <svg ref={svgRef} style={{ width: '100%', height: '100%' }} />
      </div>
      {tooltip && (
        <div className="graph-tooltip" style={{ left: tooltip.x + 'px', top: tooltip.y + 'px' }}>
          <span className={`note-card-type ${tooltip.type}`} style={{ marginBottom: 0, fontSize: '9px' }}>{tooltip.type}</span>
          <div style={{ marginTop: '4px' }}>{tooltip.title}</div>
          {tooltip.moc && <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>→ {tooltip.moc}</div>}
        </div>
      )}
    </div>
  );
}
