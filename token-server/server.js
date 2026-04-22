const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const CLIENT_ID = process.env.VIM_CLIENT_ID;
const CLIENT_SECRET = process.env.VIM_CLIENT_SECRET;
const VIM_TOKEN_URL = 'https://api.getvim.com/v1/oauth/token';
const VIM_AUTH_URL = 'https://api.getvim.com/v1/oauth/authorize';
const PORT = process.env.PORT || 3001;
const REDIRECT_URI = process.env.VIM_REDIRECT_URI || `http://localhost:${PORT}`;

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`, JSON.stringify(req.query));
  next();
});

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy',
    "default-src 'self' https://*.getvim.com https://*.trycloudflare.com; " +
    "script-src 'self' 'unsafe-inline' https://*.getvim.com https://*.trycloudflare.com; " +
    "connect-src 'self' https://*.getvim.com https://*.trycloudflare.com; " +
    "frame-ancestors *;"
  );
  next();
});

app.get('/launch', (req, res) => {
  const { launch_id } = req.query;
  const url = new URL(VIM_AUTH_URL);
  url.searchParams.set('launch_id', launch_id);
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', REDIRECT_URI);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid');
  res.redirect(url.toString());
});

app.post('/api/generate-token', async (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: 'missing code' });

  try {
    const { default: fetch } = await import('node-fetch');
    const response = await fetch(VIM_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: REDIRECT_URI,
        code,
      }),
    });

    const data = await response.json();
    console.log('Vim token response:', JSON.stringify(data));
    if (!response.ok) {
      console.error('Vim token error:', data);
      return res.status(response.status).json(data);
    }
    res.json(data);
  } catch (err) {
    console.error('Token exchange error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Serve the test iframe page
app.use(express.static(path.join(__dirname, 'public')));
app.get('/{*path}', (_, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
