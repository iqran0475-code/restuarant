<?php
/**
 * Zaika Restaurant - Book Table API (POST)
 * Handles IP daily limit, SELECT ... FOR UPDATE locking, overlap checks,
 * combined tables for custom parties, and microsecond timestamps.
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed. Use POST.'], 405);
}

$rawBody = file_get_contents('php://input');
$input = [];
if ($rawBody !== false && trim($rawBody) !== '') {
    $decoded = json_decode($rawBody, true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}
if (empty($input)) {
    $input = $_POST;
}

$customerName = trim((string)($input['customer_name'] ?? $input['customerName'] ?? ''));
$phone        = trim((string)($input['phone'] ?? $input['customerPhone'] ?? ''));
$email        = trim((string)($input['email'] ?? $input['customerEmail'] ?? ''));
$bookingDate  = trim((string)($input['booking_date'] ?? $input['reservationDate'] ?? ''));
$startTimeRaw = trim((string)($input['start_time'] ?? $input['reservationTime'] ?? ''));
$endTimeRaw   = trim((string)($input['end_time'] ?? ''));
$bookingType  = strtolower(trim((string)($input['booking_type'] ?? 'normal')));
$guestsCount  = (int)($input['guests_count'] ?? $input['guests'] ?? 0);
$remarks      = trim((string)($input['last_customer_remarks'] ?? $input['remarks'] ?? ''));
if (mb_strlen($remarks) > 500) {
    $remarks = mb_substr($remarks, 0, 500);
}

// Support single table_id/tableNumber or array table_ids for combined tables
$rawTableIds = $input['table_ids'] ?? null;
if (is_array($rawTableIds)) {
    $tableIds = array_values(array_unique(array_filter(array_map('intval', $rawTableIds), fn($v) => $v > 0)));
} else {
    $singleTable = (int)($input['table_id'] ?? $input['tableNumber'] ?? 0);
    $tableIds = $singleTable > 0 ? [$singleTable] : [];
}
sort($tableIds);

// Basic validations
if (mb_strlen($customerName) < 2 || mb_strlen($customerName) > 120) {
    jsonResponse(['success' => false, 'message' => 'Please enter your full name (2 to 120 characters).'], 400);
}

$phoneDigits = preg_replace('/\D+/', '', $phone);
if (strlen($phoneDigits) < 10 || strlen($phoneDigits) > 15) {
    jsonResponse(['success' => false, 'message' => 'Please enter a valid phone number (10 to 15 digits).'], 400);
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse(['success' => false, 'message' => 'Please enter a valid email address.'], 400);
}

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $bookingDate)) {
    jsonResponse(['success' => false, 'message' => 'Please select a valid booking date.'], 400);
}

$todayDate = date('Y-m-d');
if ($bookingDate < $todayDate) {
    jsonResponse(['success' => false, 'message' => 'Booking date cannot be in the past.'], 400);
}

$startTime = normalizeTime($startTimeRaw);
if ($startTime === null) {
    jsonResponse(['success' => false, 'message' => 'Please select a valid start time.'], 400);
}

// Default end time to +90 minutes if omitted
if ($endTimeRaw === '') {
    $endTs = strtotime($bookingDate . ' ' . $startTime) + 90 * 60;
    $endTime = date('H:i:s', $endTs);
    if (date('Y-m-d', $endTs) !== $bookingDate) {
        $endTime = '23:59:00';
    }
} else {
    $endTime = normalizeTime($endTimeRaw);
    if ($endTime === null) {
        jsonResponse(['success' => false, 'message' => 'Please select a valid end time.'], 400);
    }
}

if ($endTime <= $startTime) {
    jsonResponse(['success' => false, 'message' => 'End time must be after start time.'], 400);
}

if ($startTime < '12:00:00' || $startTime > '23:30:00') {
    jsonResponse(['success' => false, 'message' => 'Restaurant booking hours are between 12:00 PM and 11:30 PM.'], 400);
}

if (!in_array($bookingType, ['normal', 'custom'], true)) {
    $bookingType = 'normal';
}

if ($guestsCount < 1 || $guestsCount > 100) {
    jsonResponse(['success' => false, 'message' => 'Please enter a valid number of guests.'], 400);
}

if (empty($tableIds)) {
    jsonResponse(['success' => false, 'message' => 'Please select at least one available table.'], 400);
}

if ($guestsCount <= 8 && count($tableIds) > 1) {
    jsonResponse(['success' => false, 'message' => 'Combined tables are only needed for custom parties of more than 8 guests.'], 400);
}

$clientIp = getClientIp();

try {
    // 1. Check IP daily limit: 1 booking per IP per day
    $ipStmt = $pdo->prepare('SELECT booking_count FROM ip_logs WHERE ip_address = ? AND booking_date = ?');
    $ipStmt->execute([$clientIp, $todayDate]);
    $ipRow = $ipStmt->fetch();

    if ($ipRow && (int)$ipRow['booking_count'] >= 1) {
        jsonResponse([
            'success' => false,
            'code' => 'IP_DAILY_LIMIT',
            'message' => 'You have already booked a table today. You can book again tomorrow.',
        ], 429);
    }

    // 2. Start transaction and lock requested table rows with SELECT ... FOR UPDATE
    $pdo->beginTransaction();

    // Also lock ip_logs row if it exists or re-check inside transaction
    $ipLockStmt = $pdo->prepare('SELECT booking_count FROM ip_logs WHERE ip_address = ? AND booking_date = ? FOR UPDATE');
    $ipLockStmt->execute([$clientIp, $todayDate]);
    $ipLockRow = $ipLockStmt->fetch();
    if ($ipLockRow && (int)$ipLockRow['booking_count'] >= 1) {
        $pdo->rollBack();
        jsonResponse([
            'success' => false,
            'code' => 'IP_DAILY_LIMIT',
            'message' => 'You have already booked a table today. You can book again tomorrow.',
        ], 429);
    }

    $placeholders = implode(',', array_fill(0, count($tableIds), '?'));
    $lockStmt = $pdo->prepare(
        "SELECT id, table_no, seats, location FROM tables WHERE id IN ({$placeholders}) ORDER BY id ASC FOR UPDATE"
    );
    $lockStmt->execute($tableIds);
    $lockedTables = $lockStmt->fetchAll();

    if (count($lockedTables) !== count($tableIds)) {
        $pdo->rollBack();
        jsonResponse(['success' => false, 'message' => 'One or more selected tables do not exist.'], 400);
    }

    // 3. Check overlapping bookings for every requested table
    $overlapStmt = $pdo->prepare(
        "SELECT id FROM bookings
         WHERE table_id = ?
           AND booking_date = ?
           AND start_time < ?
           AND end_time > ?
           AND status != 'cancelled'
         LIMIT 1"
    );

    foreach ($tableIds as $tid) {
        $overlapStmt->execute([$tid, $bookingDate, $endTime, $startTime]);
        if ($overlapStmt->fetch()) {
            $pdo->rollBack();
            jsonResponse([
                'success' => false,
                'code' => 'TABLE_ALREADY_RESERVED',
                'message' => 'This table is just Reserved by someone else',
            ], 409);
        }
    }

    // 4. Save booking(s) with microsecond precision timestamp (first click wins)
    $microDt = DateTime::createFromFormat('U.u', sprintf('%.6F', microtime(true)));
    if ($microDt === false) {
        $microDt = new DateTime();
    }
    $microDt->setTimezone(new DateTimeZone('Asia/Karachi'));
    $bookedAtMicro = $microDt->format('Y-m-d H:i:s.u');

    $bookingCode = 'ZAIKA-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));

    $insertStmt = $pdo->prepare(
        "INSERT INTO bookings
         (booking_code, table_id, customer_name, phone, email, ip_address, booking_date, start_time, end_time, guests_count, booking_type, last_customer_remarks, booked_at_micro, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')"
    );

    $createdBookings = [];
    foreach ($lockedTables as $tbl) {
        $insertStmt->execute([
            $bookingCode,
            (int)$tbl['id'],
            $customerName,
            $phone,
            $email !== '' ? $email : null,
            $clientIp,
            $bookingDate,
            $startTime,
            $endTime,
            $guestsCount,
            $bookingType,
            $remarks !== '' ? $remarks : null,
            $bookedAtMicro,
        ]);

        $createdBookings[] = [
            'id' => (int)$pdo->lastInsertId(),
            'bookingCode' => $bookingCode,
            'tableNumber' => (int)$tbl['table_no'],
            'location' => $tbl['location'],
        ];
    }

    // 5. Record IP log for today
    $logStmt = $pdo->prepare(
        "INSERT INTO ip_logs (ip_address, booking_date, booking_count)
         VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE booking_count = booking_count + 1"
    );
    $logStmt->execute([$clientIp, $todayDate]);

    $pdo->commit();

    $tableNumbersList = array_map(fn($b) => 'Table ' . $b['tableNumber'], $createdBookings);

    jsonResponse([
        'success' => true,
        'message' => 'Table booked successfully!',
        'reservation' => [
            'bookingCode' => $bookingCode,
            'customerName' => $customerName,
            'customerEmail' => $email !== '' ? $email : 'Not provided',
            'customerPhone' => $phone,
            'tableNumber' => count($createdBookings) === 1
                ? $createdBookings[0]['tableNumber']
                : implode(', ', $tableNumbersList),
            'tableNumbers' => array_map(fn($b) => $b['tableNumber'], $createdBookings),
            'reservationDate' => $bookingDate,
            'startTime' => substr($startTime, 0, 5),
            'endTime' => substr($endTime, 0, 5),
            'guests' => $guestsCount,
            'bookingType' => $bookingType,
            'lastCustomerRemarks' => $remarks !== '' ? $remarks : null,
            'bookedAtMicro' => $bookedAtMicro,
            'specialNote' => $guestsCount > 8 ? 'Special arrangement will be made for you' : null,
            'status' => 'Confirmed',
        ],
    ], 201);
} catch (PDOException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    // Handle UNIQUE KEY unique_booking race condition
    if ((string)$e->getCode() === '23000') {
        jsonResponse([
            'success' => false,
            'code' => 'TABLE_ALREADY_RESERVED',
            'message' => 'This table is just Reserved by someone else',
        ], 409);
    }
    jsonResponse([
        'success' => false,
        'message' => 'Unable to complete booking. Please try again.',
    ], 500);
}
