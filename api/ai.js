// The AI conversation tutor. Only signed-in users of this site can call it,
// and the Anthropic API key stays on the server.
import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the Vercel environment
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';

async function signedIn(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: process.env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` },
  });
  return r.ok;
}

function parseJSON(text) {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch {}
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error('no JSON in reply');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'The AI tutor isn’t switched on for this site.' });
  if (!(await signedIn(req))) return res.status(401).json({ error: 'Please sign in again.' });
  const prompt = String((req.body && req.body.prompt) || '');
  if (!prompt || prompt.length > 30000) return res.status(400).json({ error: 'Bad request' });
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: prompt + '\n\nReply with the JSON object only.' }],
    });
    if (response.stop_reason === 'refusal') return res.status(422).json({ error: 'The tutor couldn’t answer that. Try saying it another way.' });
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return res.status(200).json(parseJSON(text));
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'The AI tutor is unavailable right now.' });
  }
}
