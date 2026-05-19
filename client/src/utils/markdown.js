/**
 * Simple markdown renderer — handles common patterns without external deps
 */
export function renderMarkdown(md) {
  if (!md) return '';
  
  let html = md
    // Escape HTML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    
    // Bold and italic
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    
    // Wiki links [[Title]]
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '<span class="wiki-link" title="$1">$2</span>')
    .replace(/\[\[([^\]]+)\]\]/g, '<span class="wiki-link">$1</span>')
    
    // Unordered lists
    .replace(/^[-*] (.+)$/gm, '<li>$1</li>')
    
    // Ordered lists  
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    
    // Horizontal rules
    .replace(/^---$/gm, '<hr/>')
    
    // Paragraphs - wrap text blocks
    .replace(/\n\n/g, '</p><p>')
    
    // Line breaks
    .replace(/\n/g, '<br/>');

  // Wrap consecutive <li> items in <ul>
  html = html.replace(/(<li>.*?<\/li>)(?:<br\/>)*/gs, (match) => {
    return '<ul>' + match.replace(/<br\/>/g, '') + '</ul>';
  });

  // Clean up nested <ul> issues
  html = html.replace(/<\/ul><ul>/g, '');

  return '<p>' + html + '</p>';
}
