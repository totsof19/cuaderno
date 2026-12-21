// Public settings the page needs: the Supabase address and its public (anon) key,
// and whether the AI tutor is switched on. No secrets are sent.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    url: process.env.SUPABASE_URL || '',
    key: process.env.SUPABASE_ANON_KEY || '',
    ai: !!process.env.ANTHROPIC_API_KEY,
  });
}
