// 예: CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
const DEFAULT_ORIGINS = 'http://localhost:5173,http://127.0.0.1:5173';

module.exports = (process.env.CORS_ORIGIN || DEFAULT_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
