<?php
/**
 * Zaika Restaurant - Check Table Availability API (GET)
 * Returns JSON of all 10 tables with real-time status:
 * - available (Green)
 * - booked (Red: active right now between start_time and end_time)
 * - reserved (Yellow: booked for the selected upcoming slot)
 * Automatically treats tables as available once current time > end_time.
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed. Use GET.'], 405);
}

$todayDate   = date('Y-m-d');
$currentTime = date('H:i:s');

$dateParam  = trim((string)($_GET['date'] ?? $todayDate));
$startParam = trim((string)($_GET['start_time'] ?? $_GET['time'] ?? ''));
$endParam   = trim((string)($_GET['end_time'] ?? ''));

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateParam)) {
    jsonResponse(['success' => false, 'message' => 'Invalid date format. Use YYYY-MM-DD.'], 400);
}

$checkStart = $startParam !== '' ? normalizeTime($startParam) : $currentTime;
if ($checkStart === null) {
    jsonResponse(['success' => false, 'message' => 'Invalid start_time format.'], 400);
}

if ($endParam !== '') {
    $checkEnd = normalizeTime($endParam);
    if ($checkEnd === null) {
        jsonResponse(['success' => false, 'message' => 'Invalid end_time format.'], 400);
    }
} else {
    $endTs = strtotime($dateParam . ' ' . $checkStart) + 90 * 60;
    $checkEnd = date('Y-m-d', $endTs) === $dateParam ? date('H:i:s', $endTs) : '23:59:59';
}

try {
    ensureSeeded($pdo);
    $tablesStmt = $pdo->query('SELECT id, table_no, seats, location FROM tables ORDER BY table_no ASC');
    $allTables = $tablesStmt->fetchAll();

    // Fetch active bookings for the selected date that haven't expired yet (if today)
    $bookingsStmt = $pdo->prepare(
        "SELECT table_id, start_time, end_time, status
         FROM bookings
         WHERE booking_date = ?
           AND status != 'cancelled'
         ORDER BY start_time ASC"
    );
    $bookingsStmt->execute([$dateParam]);
    $dayBookings = $bookingsStmt->fetchAll();

    $bookingsByTable = [];
    foreach ($dayBookings as $bk) {
        // Auto-release rule: if date is today and current time > end_time, ignore expired booking
        if ($dateParam === $todayDate && $currentTime > $bk['end_time']) {
            continue;
        }
        $tid = (int)$bk['table_id'];
        $bookingsByTable[$tid][] = $bk;
    }

    // Fetch latest non-empty customer remark per table
    $remarksStmt = $pdo->query(
        "SELECT b1.table_id, b1.last_customer_remarks
         FROM bookings b1
         INNER JOIN (
             SELECT table_id, MAX(id) AS max_id
             FROM bookings
             WHERE status != 'cancelled'
               AND last_customer_remarks IS NOT NULL
               AND TRIM(last_customer_remarks) != ''
             GROUP BY table_id
         ) b2 ON b1.id = b2.max_id"
    );
    $remarksByTable = [];
    foreach ($remarksStmt->fetchAll() as $rk) {
        $remarksByTable[(int)$rk['table_id']] = trim((string)$rk['last_customer_remarks']);
    }

    $resultTables = [];
    foreach ($allTables as $tbl) {
        $tid = (int)$tbl['id'];
        $tableBookings = $bookingsByTable[$tid] ?? [];

        $status = 'available';
        $isAvailable = true;
        $statusNote = 'Available now';
        $activeWindow = null;

        foreach ($tableBookings as $bk) {
            $bStart = $bk['start_time'];
            $bEnd   = $bk['end_time'];

            $isCurrentlyOccupied = ($dateParam === $todayDate && $currentTime >= $bStart && $currentTime <= $bEnd);
            $overlapsRequested   = ($bStart < $checkEnd && $bEnd > $checkStart);

            if ($isCurrentlyOccupied || $overlapsRequested) {
                $isAvailable = false;
                $startLabel = formatShortTime($bStart);
                $endLabel   = formatShortTime($bEnd);

                if ($isCurrentlyOccupied || $bk['status'] === 'confirmed') {
                    // Red = Booked when currently in slot, Yellow = Reserved for future slot
                    $status = $isCurrentlyOccupied ? 'booked' : 'reserved';
                    $verb   = $isCurrentlyOccupied ? 'Booked' : 'Reserved';
                    $statusNote = "{$verb} {$startLabel} - {$endLabel}, Available after {$endLabel}";
                } else {
                    $status = 'reserved';
                    $statusNote = "Reserved {$startLabel} - {$endLabel}, Available after {$endLabel}";
                }

                $activeWindow = [
                    'start_time' => substr($bStart, 0, 5),
                    'end_time' => substr($bEnd, 0, 5),
                ];
                break;
            }
        }

        // If available for requested slot, mention next upcoming booking if any exists today
        if ($isAvailable && !empty($tableBookings)) {
            $nextBk = $tableBookings[0];
            $statusNote = 'Available (Booked ' . formatShortTime($nextBk['start_time']) . ' - ' . formatShortTime($nextBk['end_time']) . ')';
        }

        $resultTables[] = [
            'id' => $tid,
            'tableNumber' => (int)$tbl['table_no'],
            'label' => 'Table ' . (int)$tbl['table_no'],
            'capacity' => (int)$tbl['seats'],
            'zone' => $tbl['location'],
            'status' => $status, // available | booked | reserved
            'isAvailable' => $isAvailable,
            'statusNote' => $statusNote,
            'lastCustomerRemarks' => $remarksByTable[$tid] ?? null,
            'activeWindow' => $activeWindow,
        ];
    }

    jsonResponse([
        'success' => true,
        'date' => $dateParam,
        'start_time' => substr($checkStart, 0, 5),
        'end_time' => substr($checkEnd, 0, 5),
        'server_time' => substr($currentTime, 0, 5),
        'tables' => $resultTables,
    ]);
} catch (PDOException $e) {
    jsonResponse(['success' => false, 'message' => 'Failed to load table availability.'], 500);
}
