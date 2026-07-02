const express = require('express');
const router  = express.Router();
const { db }  = require('../firebase');
const { aggregateWeekly } = require('../utils/compute');
const { format, startOfWeek, endOfWeek, eachDayOfInterval, parseISO } = require('date-fns');
const { fromZonedTime, toZonedTime } = require('date-fns-tz');

/**
 * GET /api/summary/daily?date=YYYY-MM-DD
 * Returns the computed daily summary for the user.
 */
router.get('/daily', async (req, res, next) => {
  try {
    const uid  = req.user.uid;
    const date = req.query.date;
    if (!date) return res.status(400).json({ error: 'date query param required (YYYY-MM-DD)' });

    const docId = `${uid}_${date}`;
    const doc   = await db.collection('dailySummary').doc(docId).get();

    if (!doc.exists) {
      return res.status(404).json({ error: 'No summary found for this date' });
    }

    res.json({ id: doc.id, ...doc.data() });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/summary/week?weekStart=YYYY-MM-DD
 * Returns daily summaries for the 7-day week starting from weekStart,
 * plus aggregated totals.
 */
router.get('/week', async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const { weekStart } = req.query;
    if (!weekStart) return res.status(400).json({ error: 'weekStart is required (YYYY-MM-DD)' });

    const start = parseISO(weekStart);
    const end   = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);

    const snap = await db.collection('dailySummary')
      .where('uid', '==', uid)
      .where('date', '>=', weekStart)
      .where('date', '<=', format(end, 'yyyy-MM-dd'))
      .orderBy('date')
      .get();

    const days    = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const totals  = aggregateWeekly(days);

    res.json({ weekStart, weekEnd: format(end, 'yyyy-MM-dd'), days, totals });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/summary/range?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
 * Returns all daily summaries in a date range.
 */
router.get('/range', async (req, res, next) => {
  try {
    const uid = req.user.uid;
    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate are required' });
    }

    const snap = await db.collection('dailySummary')
      .where('uid', '==', uid)
      .where('date', '>=', startDate)
      .where('date', '<=', endDate)
      .orderBy('date')
      .get();

    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
