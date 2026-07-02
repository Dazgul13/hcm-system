const express = require('express');
const router  = express.Router();
const { db }  = require('../firebase');
const { requireAdmin } = require('../middleware/auth');
const { computeWorkMetrics, aggregateWeekly } = require('../utils/compute');
const { format } = require('date-fns');

// All admin routes require admin role
router.use(requireAdmin);

/**
 * GET /api/admin/employees
 * Returns all employee profiles.
 */
router.get('/employees', async (req, res, next) => {
  try {
    const snap = await db.collection('users').orderBy('name').get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/employees/:uid
 * Update employee profile (name, role, timezone, schedule).
 */
router.patch('/employees/:uid', async (req, res, next) => {
  try {
    const { name, role, timezone, schedule } = req.body;
    const updates = {};
    if (name)     updates.name     = name;
    if (role)     updates.role     = role;
    if (timezone) updates.timezone = timezone;
    if (schedule?.start && schedule?.end) updates.schedule = schedule;

    await db.collection('users').doc(req.params.uid).update(updates);
    res.json({ message: 'Employee updated' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/attendance?uid=&date=YYYY-MM-DD
 * Returns attendance punches for a specific employee and date.
 */
router.get('/attendance', async (req, res, next) => {
  try {
    const { uid, date } = req.query;
    if (!uid || !date) return res.status(400).json({ error: 'uid and date are required' });

    const snap = await db.collection('attendance')
      .where('uid', '==', uid)
      .where('date', '==', date)
      .orderBy('timestamp')
      .get();

    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/admin/attendance/:punchId
 * Edit a punch record (timestamp correction).
 * Recomputes daily summary after edit.
 */
router.patch('/attendance/:punchId', async (req, res, next) => {
  try {
    const { timestamp } = req.body;
    if (!timestamp) return res.status(400).json({ error: 'timestamp is required' });

    const punchRef = db.collection('attendance').doc(req.params.punchId);
    const punchDoc = await punchRef.get();
    if (!punchDoc.exists) return res.status(404).json({ error: 'Punch not found' });

    const punchData = punchDoc.data();
    await punchRef.update({ timestamp, editedAt: new Date().toISOString(), editedBy: req.user.uid });

    // Recompute daily summary for this employee/date
    const { uid, date } = punchData;
    await recomputeSummary(uid, date);

    res.json({ message: 'Punch updated and summary recomputed' });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/report/daily?date=YYYY-MM-DD
 * Returns all employees' daily summaries for a given date.
 */
router.get('/report/daily', async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: 'date is required' });

    const snap = await db.collection('dailySummary')
      .where('date', '==', date)
      .orderBy('employeeName')
      .get();

    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/report/weekly?weekStart=YYYY-MM-DD
 * Returns weekly aggregated summaries for ALL employees.
 */
router.get('/report/weekly', async (req, res, next) => {
  try {
    const { weekStart } = req.query;
    if (!weekStart) return res.status(400).json({ error: 'weekStart is required' });

    const start   = new Date(weekStart);
    const weekEnd = format(new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');

    const snap = await db.collection('dailySummary')
      .where('date', '>=', weekStart)
      .where('date', '<=', weekEnd)
      .orderBy('date')
      .get();

    // Group by employee
    const byEmployee = {};
    for (const doc of snap.docs) {
      const data = doc.data();
      if (!byEmployee[data.uid]) {
        byEmployee[data.uid] = { uid: data.uid, name: data.employeeName, days: [] };
      }
      byEmployee[data.uid].days.push(data);
    }

    // Aggregate each employee's week
    const result = Object.values(byEmployee).map(emp => ({
      ...emp,
      totals: aggregateWeekly(emp.days),
    }));

    res.json({ weekStart, weekEnd, employees: result });
  } catch (err) {
    next(err);
  }
});

/**
 * Helper: recompute and save daily summary for uid on date.
 */
async function recomputeSummary(uid, date) {
  const userDoc = await db.collection('users').doc(uid).get();
  if (!userDoc.exists) return;
  const user = userDoc.data();

  const punches = await db.collection('attendance')
    .where('uid', '==', uid)
    .where('date', '==', date)
    .orderBy('timestamp')
    .get();

  const punchIn  = punches.docs.find(d => d.data().type === 'in');
  const punchOut = punches.docs.find(d => d.data().type === 'out');

  if (!punchIn || !punchOut) return;

  const metrics = computeWorkMetrics(
    new Date(punchIn.data().timestamp),
    new Date(punchOut.data().timestamp),
    user.schedule,
    user.timezone,
  );

  const summaryId = `${uid}_${date}`;
  await db.collection('dailySummary').doc(summaryId).set({
    uid,
    date,
    employeeName: user.name,
    punchIn:  punchIn.data().timestamp,
    punchOut: punchOut.data().timestamp,
    schedule: user.schedule,
    timezone: user.timezone,
    ...metrics,
    computedAt: new Date().toISOString(),
    recomputedBy: 'admin',
  });
}

module.exports = router;
