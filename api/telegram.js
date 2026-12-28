module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const CHAT_ID = (process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!BOT_TOKEN || !CHAT_ID) {
    console.error('Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID env var');
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch (e) {
      return res.status(400).json({ ok: false, error: 'Bad JSON' });
    }
  }
  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ ok: false, error: 'Empty body' });
  }

  let text = payload.text ? String(payload.text).trim() : '';
  if (!text) {
    return res.status(400).json({ ok: false, error: 'No text' });
  }
  if (text.length > 4096) {
    text = text.slice(0, 4093) + '...';
  }

  const tgUrl = 'https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage';

  const attempts = [
    { parse_mode: payload.parse_mode || 'Markdown', text: text },
    { text: text }
  ];

  let lastResult = null;

  for (let i = 0; i < attempts.length; i++) {
    try {
      const body = { chat_id: CHAT_ID, text: attempts[i].text };
      if (attempts[i].parse_mode) body.parse_mode = attempts[i].parse_mode;

      const tgRes = await fetch(tgUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await tgRes.json();
      lastResult = data;

      if (tgRes.ok && data && data.ok) {
        return res.status(200).json(data);
      }

      console.error('Telegram attempt ' + (i + 1) + ' failed:', JSON.stringify(data));
    } catch (err) {
      console.error('Telegram fetch error attempt ' + (i + 1) + ':', err.message);
    }
  }

  return res.status(502).json(lastResult || { ok: false, error: 'Telegram failed' });
};
