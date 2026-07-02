const express = require('express');
const router  = express.Router();
const { db }  = require('../firebase');
const { computeWorkMetrics } = require('../utils/compute');
const { format } = require('date-fns-tz');

/**
 * POST /api/attendance/punch
 * Records a punch-in or punch-out event.
 * type: 'in' | 'out'
 *
 * On punch-out, automatically computes metrics and saves dailySummary.
 */
router.post('/punch', async (req, res, next) => {
  try {
    const uid  = req.user.uid;
    const type = req.body.type; // 'in' | 'out'
    if (!['in', 'out'].includes(type)) {
      return res.status(400).json({ error: "type must be 'in' or 'out'" });
    }

    // Fetch user profile for schedule + timezone
    const userDoc = await db.collection('users').doc(uid).get();
    if (!userDoc.exists) {
      return res.status(404).json({ error: 'User profile not found. Complete registration first.' });
    }
    const user = userDoc.data();

    const now = new Date();

    // Prevent double punch
    const today = format(now, 'yyyy-MM-dd', { timeZone: user.timezone });
    const existingPunches = await db.collection('attendance')
      .where('uid', '==', uid)
      .where('date', '==', today)
      .where('type', '==', type)
      .limit(1)
      .get();

    if (!existingPunches.empty) {
      return res.status(409).json({ error: `Already punched ${type} today` });
    }

    // Save the punch record
    const punchRef = await db.collection('attendance').add({
      uid,
      type,
      timestamp: now.toISOString(),
      date: today,
      timezone: user.timezone,
    });

    let metrics = null;

    // If punching out: find today's punch-in and compute metrics
    if (type === 'out') {
      const punchInQuery = await db.collection('attendance')
        .where('uid', '==', uid)
        .where('date', '==', today)
        .where('type', '==', 'in')
        .limit(1)
        .get();

      if (!punchInQuery.empty) {
        const punchInDoc = punchInQuery.docs[0].data();
        const punchIn  = new Date(punchInDoc.timestamp);
        const punchOut = now;

        metrics = computeWorkMetrics(punchIn, punchOut, user.schedule, user.timezone);

        // Save/overwrite the daily summary
        const summaryId = `${uid}_${today}`;
        await db.collection('dailySummary').doc(summaryId).set({
          uid,
          date: today,
          employeeName: user.name,
          punchIn:  punchIn.toISOString(),
          punchOut: punchOut.toISOString(),
          schedule: user.schedule,
          timezone: user.timezone,
          ...metrics,
          computedAt: now.toISOString(),
        });
      }
    }

    res.status(201).json({
      message: `Punch ${type} recorded`,
      punchId: punchRef.id,
      timestamp: now.toISOString(),
      metrics,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/attendance/today
 * Returns today's punch records for the logged-in user.
 */
router.get('/today', async (req, res, next) => {
  try {
    const uid     = req.user.uid;
    const userDoc = await db.collection('users').doc(uid).get();
    const tz      = userDoc.data()?.timezone || 'Asia/Manila';
    const today   = format(new Date(), 'yyyy-MM-dd', { timeZone: tz });

    const snap = await db.collection('attendance')
      .where('uid', '==', uid)
      .where('date', '==', today)
      .orderBy('timestamp')
      .get();

    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/attendance/history?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 * Returns attendance records for a date range.
 */
router.get('/history', async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const snap = await db.collection('attendance')
      .where('uid', '==', uid)
      .where('date', '>=', startDate)
      .where('date', '<=', endDate)
      .orderBy('date')
      .orderBy('timestamp')
      .get();

    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
