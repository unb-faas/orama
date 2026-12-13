const crypto = require('crypto');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function getAuthSecret() {
  return process.env.AUTH_SECRET || 'orama-default-auth-secret';
}

/**
 * Parses AUTH_USERS from environment in "user:pass,user2:pass2" format.
 */
function parseConfiguredUsers() {
  const raw = (process.env.AUTH_USERS || '').trim();
  if (!raw) return [];

  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const idx = entry.indexOf(':');
      if (idx === -1) return null;
      return {
        username: entry.slice(0, idx).trim(),
        password: entry.slice(idx + 1).trim(),
      };
    })
    .filter((u) => u && u.username && u.password);
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

module.exports = () => {
  const login = async (req, res) => {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const users = parseConfiguredUsers();
    const matched = users.find(
      (u) => u.username === String(username).trim() && u.password === String(password)
    );

    if (!matched) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = signToken({
      username: matched.username,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    return res.json({
      token,
      user: { username: matched.username },
    });
  };

  const me = async (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Basic ')) {
      try {
        const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
        const idx = decoded.indexOf(':');
        if (idx !== -1) {
          const username = decoded.slice(0, idx).trim();
          const password = decoded.slice(idx + 1).trim();
          const matched = parseConfiguredUsers().find(
            (u) => u.username === username && u.password === password
          );
          if (matched) {
            return res.json({ user: { username: matched.username } });
          }
        }
      } catch {
        // fall through to 401
      }
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const payload = verifyToken(token);

    if (!payload) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    return res.json({
      user: { username: payload.username },
    });
  };

  return {
    login,
    me,
  };
};
