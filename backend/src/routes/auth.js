const express = require('express');
const router  = express.Router();
const { db, auth } = require('../firebase');
const { verifyToken } = require('../middleware/auth');

/**
 * POST /api/auth/register
 * Called after Firebase client-side signup.
 * Creates the Firestore user document with profile + schedule.
 */
router.post('/register', verifyToken, async (req, res, next) => {
  try {
    const { name, timezone, schedule, role } = req.body;
    const uid = req.user.uid;

    if (!name || !schedule?.start || !schedule?.end) {
      return res.status(400).json({ error: 'name, schedule.start, and schedule.end are required' });
    }

    // Only allow self-assignment of 'employee' role; admins set roles separately
    const safeRole = role === 'admin' ? 'employee' : (role || 'employee');

    const userRef = db.collection('users').doc(uid);
    const existing = await userRef.get();
    if (existing.exists) {
      return res.status(409).json({ error: 'User profile already exists' });
    }

    await userRef.set({
      uid,
      name,
      email: req.user.email,
      role: safeRole,
      timezone: timezone || 'Asia/Manila',
      schedule: {
        start: schedule.start,
        end:   schedule.end,
      },
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ message: 'Profile created', uid });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns the logged-in user's Firestore profile.
 */
router.get('/me', verifyToken, async (req, res, next) => {
  try {
    const doc = await db.collection('users').doc(req.user.uid).get();
    if (!doc.exists) {
      return res.status(404).json({ error: 'User profile not found' });
    }
    res.json(doc.data());
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/auth/me
 * Update own profile (name, timezone, schedule).
 */
router.patch('/me', verifyToken, async (req, res, next) => {
  try {
    const { name, timezone, schedule } = req.body;
    const updates = {};
    if (name)     updates.name     = name;
    if (timezone) updates.timezone = timezone;
    if (schedule?.start && schedule?.end) updates.schedule = schedule;

    await db.collection('users').doc(req.user.uid).update(updates);
    res.json({ message: 'Profile updated' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
