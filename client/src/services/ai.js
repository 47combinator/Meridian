import { buildSystemPrompt, VAULT_CONTEXT } from './vault-context.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

/**
 * Save note to cloud server (fire-and-forget, doesn't block UI)
 */
export async function saveToCloud(noteData) {
  const cloudUrl = localStorage.getItem('meridian_cloud_url') || '';
  if (!cloudUrl) return;
  try {
    await fetch(`${cloudUrl}/api/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(noteData)
    });
  } catch (err) {
    console.warn('Cloud save failed (will retry on next sync):', err.message);
  }
}

export function setCloudUrl(url) {
  localStorage.setItem('meridian_cloud_url', url);
}

export function getCloudUrl() {
  return localStorage.getItem('meridian_cloud_url') || '';
}

export function setGroqKey(key) {
  localStorage.setItem('meridian_groq_key', key);
}

export function getGroqKey() {
  return localStorage.getItem('meridian_groq_key') || '';
}

/**
 * Expand a thought using Groq API (client-side, no server needed)
 */
export async function expandThought(thought, description = '', existingLocalNotes = []) {
  const systemPrompt = buildSystemPrompt();

  const localContext = existingLocalNotes.length > 0
    ? `\n\nRecently captured notes in this session:\n${existingLocalNotes.map(n => `- "${n.title}"`).join('\n')}`
    : '';

  const prompt = `Expand this thought into a structured knowledge note for my Obsidian vault.

Raw thought: "${thought}"
${description ? `Additional context: "${description}"` : ''}
${localContext}

Respond in this exact JSON format (raw JSON only, no markdown fences):
{
  "title": "Clear, concise title",
  "content": "Full markdown content. MUST include: ## Core Idea, ## Key Insights (bullet points), ## Questions to Explore, ## Connected To (with [[wiki-links]] to existing vault notes). Write naturally, not robotically.",
  "type": "fleeting or permanent",
  "tags": ["tag1", "tag2"],
  "suggested_moc": "Name of the most relevant MOC this connects to, or null",
  "suggested_folder": "Where this should live (e.g. '0 Inbox', '2 Areas/AI Research', '3 Resources/CS50')",
  "related_existing_notes": ["exact names of existing vault notes this connects to"],
  "questions": ["follow-up question 1", "follow-up question 2"]
}

Rules:
- 150-300 words in content. Dense, insightful, never fluffy.
- Tags: lowercase, hyphenated, 3-5 tags.
- MUST reference existing vault notes with [[wiki-links]] in the Connected To section.
- The suggested_moc should be one of the actual MOCs in the vault.
- Return ONLY valid JSON.`;

  try {
    const apiKey = localStorage.getItem('meridian_groq_key') || '';
    if (!apiKey) throw new Error('No API key set. Go to Settings and enter your Groq API key.');
    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Groq API error: ${response.status} — ${err}`);
    }

    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
  } catch (error) {
    console.error('AI expansion failed:', error);
    return {
      title: thought.substring(0, 60),
      content: `## Captured Thought\n\n${thought}\n\n${description ? `### Context\n${description}\n\n` : ''}## Connected To\n- (process manually)\n\n*AI expansion failed: ${error.message}*`,
      type: 'fleeting',
      tags: ['unprocessed'],
      suggested_moc: null,
      suggested_folder: '0 Inbox',
      related_existing_notes: [],
      questions: []
    };
  }
}
