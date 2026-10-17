// The previous endpoint exposed one shared financial record without authentication.
// Keep it unavailable until authenticated, per-user storage is implemented.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(503).json({
    error: 'Cloud sync is unavailable. Your plan is stored on this device.',
  });
}
