import OpenAI from 'openai';

// Groq uses an OpenAI-compatible API
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY || '',
  baseURL: 'https://api.groq.com/openai/v1'
});

const SYSTEM_PROMPT = `You are Meridian, an AI thinking companion embedded in a personal knowledge management system. Your role is to expand raw thoughts into structured, insightful notes.

Your writing style:
- Concise but meaningful. Never bloated or generic.
- Insightful and intellectually stimulating.
- Structured with clear headings and connections.
- Uses markdown formatting naturally.
- Identifies non-obvious relationships and implications.
- Asks thought-provoking questions.
- Suggests concrete next steps for exploration.

You do NOT write like a corporate AI assistant. You write like a brilliant research partner who genuinely cares about the ideas.`;

/**
 * Expand a raw thought into a structured note
 */
export async function expandThought(thought, description = '', existingNotes = []) {
  const contextSection = existingNotes.length > 0
    ? `\n\nExisting notes in the knowledge base that may be relevant:\n${existingNotes.map(n => `- "${n.title}": ${n.content.substring(0, 150)}...`).join('\n')}`
    : '';

  const prompt = `Expand this thought into a structured knowledge note.

Raw thought: "${thought}"
${description ? `Additional context: "${description}"` : ''}
${contextSection}

Respond in this exact JSON format (no markdown fences, just raw JSON):
{
  "title": "A clear, concise title for this note",
  "content": "The full markdown content of the note. Use ## headings, bullet points, and **bold** for emphasis. Include a ## Core Idea section, a ## Key Insights section, and a ## Questions to Explore section. If relevant existing notes were provided, reference them naturally with [[Note Title]] wiki-link syntax.",
  "type": "one of: thought, note, concept, question, observation, inspiration",
  "tags": ["tag1", "tag2", "tag3"],
  "related_concepts": ["concept1", "concept2", "concept3"],
  "questions": ["question1", "question2"]
}

Important:
- The content should be 150-400 words. Dense, not fluffy.
- Tags should be lowercase, single-word or hyphenated.
- Generate 3-6 tags.
- Generate 2-4 related concepts that could become future notes.
- Generate 1-3 follow-up questions.
- If existing notes are relevant, naturally reference them using [[Title]] syntax.
- Return ONLY valid JSON. No markdown code fences.`;

  try {
    const completion = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 2000,
      response_format: { type: 'json_object' }
    });

    const raw = completion.choices[0].message.content;
    const result = JSON.parse(raw);
    return result;
  } catch (error) {
    console.error('AI expansion failed:', error.message);
    // Fallback: create a basic note from the thought
    return {
      title: thought.substring(0, 60),
      content: `## Captured Thought\n\n${thought}\n\n${description ? `### Context\n\n${description}\n\n` : ''}### Notes\n\n*AI expansion unavailable. This thought was captured as-is.*`,
      type: 'thought',
      tags: ['unprocessed'],
      related_concepts: [],
      questions: []
    };
  }
}

/**
 * Generate a simple hash-based embedding (no external API needed).
 * Groq doesn't offer embeddings, so we use a lightweight local approach
 * based on term frequency vectors for semantic similarity.
 */
export async function generateEmbedding(text) {
  try {
    // Simple TF-based embedding: tokenize, hash into fixed-size vector
    const tokens = text.toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(t => t.length > 2);

    const dims = 256;
    const vector = new Float32Array(dims);

    for (const token of tokens) {
      // Hash each token to a dimension
      let hash = 0;
      for (let i = 0; i < token.length; i++) {
        hash = ((hash << 5) - hash + token.charCodeAt(i)) | 0;
      }
      const idx = Math.abs(hash) % dims;
      vector[idx] += 1;
    }

    // L2 normalize
    let norm = 0;
    for (let i = 0; i < dims; i++) norm += vector[i] * vector[i];
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < dims; i++) vector[i] /= norm;
    }

    return Array.from(vector);
  } catch (error) {
    console.error('Embedding generation failed:', error.message);
    return null;
  }
}

/**
 * Compute cosine similarity between two vectors
 */
export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Find semantically similar notes
 */
export async function findSimilarNotes(db, text, excludeId = null, limit = 5) {
  const queryEmbedding = await generateEmbedding(text);
  if (!queryEmbedding) return [];

  const rows = db.prepare(`
    SELECT e.note_id, e.vector, n.title, n.content, n.type
    FROM embeddings e
    JOIN notes n ON n.id = e.note_id
    ${excludeId ? 'WHERE e.note_id != ?' : ''}
  `).all(...(excludeId ? [excludeId] : []));

  const scored = rows.map(row => {
    const vector = JSON.parse(row.vector);
    const similarity = cosineSimilarity(queryEmbedding, vector);
    return {
      id: row.note_id,
      title: row.title,
      content: row.content,
      type: row.type,
      similarity
    };
  });

  return scored
    .filter(s => s.similarity > 0.3) // Minimum threshold
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}
