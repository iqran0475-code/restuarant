import { callRpc } from './_lib/supabase.js';
import { enforceRateLimit } from './_lib/rateLimit.js';
import { validateDateAndTime } from './_lib/validation.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({
      success: false,
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed. Use GET.',
    });
  }

  const allowed = await enforceRateLimit(req, res, {
    bucket: 'get_availability',
    maxRequests: 40,
    windowSeconds: 60,
  });
  if (!allowed) return;

  const { date, time } = req.query || {};
  const check = validateDateAndTime(date, time);
  if (!check.valid) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_QUERY',
      message: check.errors[0],
      errors: check.errors,
    });
  }

  try {
    const rows = await callRpc('get_table_availability', {
      p_date: check.date,
      p_time: check.time,
    });

    const tables = Array.isArray(rows)
      ? rows.map((row) => ({
          tableNumber: row.table_number,
          label: row.label,
          capacity: row.capacity,
          zone: row.zone,
          isAvailable: Boolean(row.is_available),
        }))
      : [];

    return res.status(200).json({
      success: true,
      date: check.date,
      time: check.time,
      tables,
    });
  } catch (err) {
    console.error('Availability lookup error:', err);
    return res.status(500).json({
      success: false,
      code: 'SERVER_ERROR',
      message: 'Unable to retrieve table availability right now. Please try again.',
    });
  }
}
