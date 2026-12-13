/**
 * Server-side input validation for Zaika Restaurant reservations.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Returns current date (YYYY-MM-DD) and time (HH:MM) in Asia/Karachi (PKT, UTC+5).
 */
function getKarachiNow() {
  const now = new Date();
  const pkt = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  const yyyy = pkt.getUTCFullYear();
  const mm = String(pkt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(pkt.getUTCDate()).padStart(2, '0');
  const hh = String(pkt.getUTCHours()).padStart(2, '0');
  const min = String(pkt.getUTCMinutes()).padStart(2, '0');
  return {
    date: `${yyyy}-${mm}-${dd}`,
    time: `${hh}:${min}`,
  };
}

export function validateDateAndTime(dateStr, timeStr) {
  const errors = [];
  const cleanDate = typeof dateStr === 'string' ? dateStr.trim() : '';
  const cleanTime = typeof timeStr === 'string' ? timeStr.trim() : '';

  if (!DATE_REGEX.test(cleanDate)) {
    errors.push('Please select a valid reservation date (YYYY-MM-DD).');
  } else {
    const [y, m, d] = cleanDate.split('-').map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    if (
      parsed.getUTCFullYear() !== y ||
      parsed.getUTCMonth() !== m - 1 ||
      parsed.getUTCDate() !== d
    ) {
      errors.push('Selected reservation date is not a valid calendar date.');
    }
  }

  if (!TIME_REGEX.test(cleanTime)) {
    errors.push('Please select a valid reservation time (HH:MM).');
  } else {
    const [hh, mm] = cleanTime.split(':').map(Number);
    const totalMinutes = hh * 60 + mm;
    // Opening hours: 12:00 PM (720) to 11:30 PM (1410)
    if (totalMinutes < 12 * 60 || totalMinutes > 23 * 60 + 30) {
      errors.push('Reservations are available between 12:00 PM and 11:30 PM.');
    }
  }

  if (errors.length === 0) {
    const now = getKarachiNow();
    if (cleanDate < now.date) {
      errors.push('Reservation date cannot be in the past.');
    } else if (cleanDate === now.date && cleanTime < now.time) {
      errors.push('Reservation time for today cannot be in the past.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    date: cleanDate,
    time: cleanTime,
  };
}

export function validateReservationPayload(body) {
  const errors = [];
  const data = body && typeof body === 'object' ? body : {};

  const customerName = typeof data.customerName === 'string' ? data.customerName.trim() : '';
  if (customerName.length < 2 || customerName.length > 100) {
    errors.push('Full Name must be between 2 and 100 characters.');
  }

  const customerEmail = typeof data.customerEmail === 'string' ? data.customerEmail.trim() : '';
  if (!EMAIL_REGEX.test(customerEmail) || customerEmail.length > 150) {
    errors.push('Please enter a valid email address.');
  }

  const customerPhone = typeof data.customerPhone === 'string' ? data.customerPhone.trim() : '';
  const phoneDigits = customerPhone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.push('Phone number must contain between 10 and 15 digits.');
  }

  const dateTimeCheck = validateDateAndTime(data.reservationDate, data.reservationTime);
  if (!dateTimeCheck.valid) {
    errors.push(...dateTimeCheck.errors);
  }

  const guests = Number(data.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > 12) {
    errors.push('Number of guests must be between 1 and 12.');
  }

  const tableNumber = Number(data.tableNumber);
  if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > 10) {
    errors.push('Please select a valid table (Table 1 to Table 10).');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      customerName,
      customerEmail: customerEmail.toLowerCase(),
      customerPhone,
      reservationDate: dateTimeCheck.date,
      reservationTime: dateTimeCheck.time,
      guests,
      tableNumber,
    },
  };
}
