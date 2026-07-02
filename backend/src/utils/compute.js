/**
 * HCM Computation Engine
 *
 * All time calculations for a single workday:
 *   - Regular hours (up to scheduled shift duration)
 *   - Overtime (OT): minutes worked beyond shift end
 *   - Night Differential (ND): minutes worked between 22:00–06:00
 *   - Late: minutes clocked in after shift start
 *   - Undertime: minutes clocked out before shift end
 *
 * schedule = { start: 'HH:MM', end: 'HH:MM' }  (24-hour, user's local timezone)
 * punchIn / punchOut are JS Date objects (UTC internally, converted via timezone)
 */

const { fromZonedTime, toZonedTime, format } = require('date-fns-tz');
const {
  differenceInMinutes,
  parseISO,
  startOfDay,
  addHours,
  addMinutes,
  isWithinInterval,
} = require('date-fns');

const MINUTES_PER_HOUR = 60;

/**
 * Parse "HH:MM" string into { hours, minutes }
 */
function parseTime(str) {
  const [h, m] = str.split(':').map(Number);
  return { hours: h, minutes: m };
}

/**
 * Given a date (in user timezone) and a time string "HH:MM",
 * return a Date object for that clock time on that day (UTC).
 */
function timeOnDay(dayDate, timeStr, timezone) {
  const { hours, minutes } = parseTime(timeStr);
  const localStr = format(dayDate, 'yyyy-MM-dd', { timeZone: timezone });
  const combined = `${localStr}T${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:00`;
  return fromZonedTime(combined, timezone);
}

/**
 * Compute minutes of overlap between [a, b] and [c, d].
 */
function overlapMinutes(aStart, aEnd, bStart, bEnd) {
  const start = Math.max(aStart.getTime(), bStart.getTime());
  const end   = Math.min(aEnd.getTime(),   bEnd.getTime());
  return Math.max(0, (end - start) / 60000);
}

/**
 * Compute ND minutes for a worked interval.
 * Night differential covers 22:00–06:00 (next day).
 * We split across midnight if needed.
 */
function computeNightDiff(punchIn, punchOut, timezone) {
  // Night window for the punch-in day: 22:00 that day → 06:00 next day
  const workedDate = toZonedTime(punchIn, timezone);
  const ndStart = timeOnDay(workedDate, '22:00', timezone);
  const ndEnd   = timeOnDay(workedDate, '06:00', timezone);
  // ndEnd is actually the NEXT calendar day at 06:00
  const ndEndNextDay = new Date(ndEnd.getTime() + 24 * 60 * 60 * 1000);

  let nd = overlapMinutes(punchIn, punchOut, ndStart, ndEndNextDay);

  // Also check previous day's night window (for shifts that started yesterday night)
  const ndStartPrev = new Date(ndStart.getTime() - 24 * 60 * 60 * 1000);
  nd += overlapMinutes(punchIn, punchOut, ndStartPrev, ndEnd);

  return Math.round(nd);
}

/**
 * Main computation function.
 *
 * @param {Date}   punchIn   - time employee clocked in
 * @param {Date}   punchOut  - time employee clocked out
 * @param {Object} schedule  - { start: 'HH:MM', end: 'HH:MM' }
 * @param {string} timezone  - IANA timezone string (e.g. 'Asia/Manila')
 * @returns {Object} metrics in minutes and hours
 */
function computeWorkMetrics(punchIn, punchOut, schedule, timezone) {
  if (!punchIn || !punchOut) throw new Error('Both punchIn and punchOut are required');
  if (punchOut <= punchIn)    throw new Error('punchOut must be after punchIn');

  const workedDate  = toZonedTime(punchIn, timezone);
  const shiftStart  = timeOnDay(workedDate, schedule.start, timezone);
  const shiftEnd    = timeOnDay(workedDate, schedule.end,   timezone);

  // Handle overnight shifts (e.g. 22:00–06:00)
  const effectiveShiftEnd = shiftEnd <= shiftStart
    ? new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000)
    : shiftEnd;

  const scheduledMinutes = differenceInMinutes(effectiveShiftEnd, shiftStart);

  // --- Late ---
  // Minutes between shift start and actual clock-in (if employee arrived late)
  const lateMinutes = Math.max(0, differenceInMinutes(punchIn, shiftStart));

  // --- Undertime ---
  // Minutes between actual clock-out and shift end (if employee left early)
  const undertimeMinutes = Math.max(0, differenceInMinutes(effectiveShiftEnd, punchOut));

  // --- Overtime ---
  // Minutes worked beyond the scheduled shift end
  const otMinutes = Math.max(0, differenceInMinutes(punchOut, effectiveShiftEnd));

  // --- Regular hours ---
  // Actual worked time clamped to the scheduled window
  const regularMinutes = overlapMinutes(punchIn, punchOut, shiftStart, effectiveShiftEnd);

  // --- Night Differential ---
  const ndMinutes = computeNightDiff(punchIn, punchOut, timezone);

  // Helper: round to 2 decimal places
  const toHours = (mins) => Math.round((mins / MINUTES_PER_HOUR) * 100) / 100;

  return {
    // Raw minutes (for precise storage)
    lateMinutes:      Math.round(lateMinutes),
    undertimeMinutes: Math.round(undertimeMinutes),
    otMinutes:        Math.round(otMinutes),
    regularMinutes:   Math.round(regularMinutes),
    ndMinutes:        Math.round(ndMinutes),
    totalWorkedMinutes: Math.round(differenceInMinutes(punchOut, punchIn)),
    scheduledMinutes:   Math.round(scheduledMinutes),

    // Hours (for display)
    lateHours:      toHours(lateMinutes),
    undertimeHours: toHours(undertimeMinutes),
    otHours:        toHours(otMinutes),
    regularHours:   toHours(regularMinutes),
    ndHours:        toHours(ndMinutes),
    totalWorkedHours: toHours(differenceInMinutes(punchOut, punchIn)),
  };
}

/**
 * Aggregate multiple daily metrics into a weekly summary.
 */
function aggregateWeekly(dailyRecords) {
  const sum = {
    regularMinutes: 0,
    otMinutes: 0,
    ndMinutes: 0,
    lateMinutes: 0,
    undertimeMinutes: 0,
    totalWorkedMinutes: 0,
    daysPresent: 0,
  };

  for (const r of dailyRecords) {
    sum.regularMinutes     += r.regularMinutes     || 0;
    sum.otMinutes          += r.otMinutes          || 0;
    sum.ndMinutes          += r.ndMinutes          || 0;
    sum.lateMinutes        += r.lateMinutes        || 0;
    sum.undertimeMinutes   += r.undertimeMinutes   || 0;
    sum.totalWorkedMinutes += r.totalWorkedMinutes || 0;
    if ((r.totalWorkedMinutes || 0) > 0) sum.daysPresent++;
  }

  const toHours = (mins) => Math.round((mins / MINUTES_PER_HOUR) * 100) / 100;

  return {
    ...sum,
    regularHours:     toHours(sum.regularMinutes),
    otHours:          toHours(sum.otMinutes),
    ndHours:          toHours(sum.ndMinutes),
    lateHours:        toHours(sum.lateMinutes),
    undertimeHours:   toHours(sum.undertimeMinutes),
    totalWorkedHours: toHours(sum.totalWorkedMinutes),
  };
}

module.exports = { computeWorkMetrics, aggregateWeekly, computeNightDiff };
