const { auth } = require('../firebase');

/**
 * Verifies Firebase ID token from Authorization header.
 * Attaches decoded token to req.user.
 */
async function verifyToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Missing auth token' });
  }

  try {
    const decoded = await auth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Requires the user to have role: 'admin' in their Firestore document.
 * Must be used AFTER verifyToken.
 */
async function requireAdmin(req, res, next) {
  const { db } = require('../firebase');
  try {
    const userDoc = await db.collection('users').doc(req.user.uid).get();
    if (!userDoc.exists || userDoc.data().role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.userProfile = userDoc.data();
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Failed to verify role' });
  }
}

module.exports = { verifyToken, requireAdmin };
