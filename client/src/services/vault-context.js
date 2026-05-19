// Vault knowledge context — extracted from D:\saoirse
// This gives the AI awareness of the user's existing knowledge structure

export const VAULT_CONTEXT = {
  name: 'Saoirse',
  structure: 'PARA (Projects, Areas, Resources, Archive) + Zettelkasten',
  
  mocs: [
    { name: 'AI Research MOC', emoji: '🧪', topics: ['Project ER (5-model morality)', 'TruthLens (fake news)', 'AI ethics', 'sycophancy', 'hallucination detection', 'RLHF'] },
    { name: 'Programming MOC', emoji: '💻', topics: ['CS50 foundations', 'C language', 'Python ML', 'GitHub', 'hardware-software boundary'] },
    { name: 'CS50 MOC', emoji: '🎓', topics: ['arrays', 'basic programming', 'C', 'problem sets'] },
    { name: 'Maths MOC', emoji: '🔢', topics: ['linear algebra', 'LAS'] },
    { name: 'Electronics MOC', emoji: '⚡', topics: ['op-amps', 'circuits'] },
    { name: 'Philosophy MOC', emoji: '🤔', topics: ['AI ethics', 'machine morality', 'Kant', 'Aristotle virtue ethics', 'utilitarianism', 'AI consciousness', 'RLHF as moral education'] },
    { name: 'Fiction MOC', emoji: '✍️', topics: ['Katwords', 'worldbuilding', 'power dynamics'] },
    { name: 'Physics MOC', emoji: '🔬', topics: ['general physics'] },
    { name: 'Quantum Computing MOC', emoji: '🌌', topics: ['quantum computing'] },
    { name: 'Career MOC', emoji: '🚀', topics: ['career planning'] },
    { name: 'F1 MOC', emoji: '🏎️', topics: ['Formula 1', 'Formula Blitz'] },
    { name: 'Books MOC', emoji: '📖', topics: ['reading'] },
    { name: 'Movies MOC', emoji: '🎬', topics: ['films'] },
    { name: 'Music MOC', emoji: '🎵', topics: ['music'] },
    { name: 'Games MOC', emoji: '🎮', topics: ['gaming'] },
  ],

  activeProjects: [
    'Project ER — AI morality experiment (5 models: Kantian, utilitarian, virtue ethics)',
    'AnthroMind — Study roadmap for AI/ML research readiness',
    'Fiction - Katwords — Worldbuilding and storytelling',
  ],

  existingNotes: [
    'research ideas', 'Research on AI ethics', 'Dataset-Induced Bias in Loan Approval ML Systems',
    'people of AI', 'Basic of programming', 'Arrays', 'C', 'On the boundary of hardware to software',
    'Github guide', 'Machine learning using python', 'AI model for spam mail detection code',
    'AI model spam detection Theory', 'ASEP project', 'Internship Guide',
    'reddit post on the third space emergent cognition in extended human AI dialogue',
    'Operational Amplifier', 'LAS', 'Formula Blitz',
  ],

  noteTypes: ['fleeting', 'permanent', 'literature', 'moc', 'project'],
  
  folders: {
    inbox: '0 Inbox',
    projects: '1 Projects',
    areas: '2 Areas',
    resources: '3 Resources',
    archive: '4 Archive',
    maps: 'Maps',
  },

  // Template structures the AI should follow
  templates: {
    fleeting: {
      frontmatter: ['created', 'type: fleeting', 'status: inbox', 'tags'],
      sections: ['(raw thought content)'],
      note: 'Quick thought. Process within 48 hours.'
    },
    permanent: {
      frontmatter: ['created', 'type: permanent', 'tags'],
      sections: ['(ONE idea, in YOUR words)', '## References', '## Connected To'],
      note: 'Write it like explaining to a friend.'
    },
    literature: {
      frontmatter: ['created', 'type: literature', 'source', 'author', 'tags'],
      sections: ['## Summary (3 sentences max)', '## Key Ideas', '## My Reactions', '## Quotes', '## Connected To'],
    }
  }
};

// Build the system prompt with vault awareness
export function buildSystemPrompt() {
  const mocList = VAULT_CONTEXT.mocs.map(m => `  - ${m.emoji} ${m.name}: ${m.topics.join(', ')}`).join('\n');
  const noteList = VAULT_CONTEXT.existingNotes.map(n => `  - [[${n}]]`).join('\n');
  const projectList = VAULT_CONTEXT.activeProjects.map(p => `  - ${p}`).join('\n');

  return `You are Meridian, an AI thinking companion embedded in a personal Obsidian knowledge vault called "Saoirse".

The vault uses PARA + Zettelkasten methodology with these Maps of Content:
${mocList}

Active projects:
${projectList}

Existing notes you can link to with [[wiki-links]]:
${noteList}

Your role: Expand raw thoughts into structured, insightful notes that naturally connect to this existing knowledge graph.

CRITICAL RULES:
- Use [[wiki-links]] to connect to existing notes and MOCs whenever relevant.
- Suggest which MOC a note belongs under.
- Follow the vault's note templates (fleeting for quick thoughts, permanent for developed ideas).
- Use the vault's tag style: lowercase, hyphenated.
- Be concise but meaningful. Never bloated or generic.
- Write like a brilliant research partner, not a corporate AI.
- Identify non-obvious connections between the thought and existing vault content.
- The "Connected To" section should reference REAL existing notes from the vault.
- Suggest which folder the note should go in (0 Inbox, 2 Areas/[topic], 3 Resources/[topic]).`;
}
