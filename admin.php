<?php
/**
 * Zaika Restaurant - Admin Panel (login: admin / 12345)
 * View all bookings with microsecond timestamps and cancel bookings to free tables.
 */

declare(strict_types=1);

session_start();
require_once __DIR__ . '/db.php';

$ADMIN_USER = 'admin';
$ADMIN_PASS = '12345';

if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: admin.php');
    exit;
}

$loginError = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action']) && $_POST['action'] === 'login') {
    $user = trim((string)($_POST['username'] ?? ''));
    $pass = (string)($_POST['password'] ?? '');
    if ($user === $ADMIN_USER && $pass === $ADMIN_PASS) {
        $_SESSION['zaika_admin'] = true;
        header('Location: admin.php');
        exit;
    }
    $loginError = 'Invalid username or password.';
}

$isLoggedIn = !empty($_SESSION['zaika_admin']);
$flashMsg = '';

if ($isLoggedIn && $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['action'])) {
    if ($_POST['action'] === 'cancel' && isset($_POST['booking_id'])) {
        $bookingId = (int)$_POST['booking_id'];
        $stmt = $pdo->prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?");
        $stmt->execute([$bookingId]);
        $flashMsg = "Booking #{$bookingId} has been cancelled and the table is now free.";
    }
}

$bookings = [];
if ($isLoggedIn) {
    $stmt = $pdo->query(
        "SELECT b.*, t.table_no, t.location
         FROM bookings b
         JOIN tables t ON t.id = b.table_id
         ORDER BY b.booking_date DESC, b.booked_at_micro DESC"
    );
    $bookings = $stmt->fetchAll();
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Panel - ZAIKA Restaurant</title>
  <link rel="stylesheet" href="style.css">
  <style>
    .admin-wrap { max-width: 1200px; margin: 40px auto; padding: 24px; background: #fff; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .admin-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 2px solid #f0ead8; padding-bottom: 12px; }
    .admin-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .admin-table th, .admin-table td { padding: 10px 8px; border-bottom: 1px solid #ece6d8; text-align: left; }
    .admin-table th { background: #1a3c34; color: #f6e7c1; font-weight: 600; }
    .badge { padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: uppercase; }
    .badge-confirmed { background: #def7ec; color: #166534; }
    .badge-reserved { background: #fef3c7; color: #92400e; }
    .badge-cancelled { background: #fde8e8; color: #9b1c1c; }
    .btn-cancel { background: #b91c1c; color: #fff; border: none; padding: 6px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; }
    .btn-cancel:hover { background: #991b1b; }
    .login-box { max-width: 380px; margin: 60px auto; padding: 28px; background: #fff; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
  </style>
</head>
<body>
  <header class="site-header">
    <a href="index.html" class="logo-container">
      <span class="logo-title">ZAIKA</span>
      <span class="logo-subtitle">Admin Panel</span>
    </a>
    <div class="nav-wrapper">
      <nav class="nav-menu">
        <a href="index.html" class="nav-link">Home</a>
        <a href="reservation.html" class="nav-link">Reservation</a>
        <?php if ($isLoggedIn): ?>
          <a href="admin.php?logout=1" class="nav-link">Logout</a>
        <?php endif; ?>
      </nav>
    </div>
  </header>

  <?php if (!$isLoggedIn): ?>
    <div class="login-box">
      <h2 style="margin-bottom:14px; color:#1a3c34;">Admin Login</h2>
      <?php if ($loginError !== ''): ?>
        <div class="reservation-alert error" style="margin-bottom:12px;"><?= htmlspecialchars($loginError) ?></div>
      <?php endif; ?>
      <form method="POST" action="admin.php">
        <input type="hidden" name="action" value="login">
        <div class="reservation-form-group">
          <label class="reservation-label" for="username">Username</label>
          <input class="reservation-input" type="text" id="username" name="username" required>
        </div>
        <div class="reservation-form-group">
          <label class="reservation-label" for="password">Password</label>
          <input class="reservation-input" type="password" id="password" name="password" required>
        </div>
        <button type="submit" class="btn-confirm-booking">Sign In</button>
      </form>
    </div>
  <?php else: ?>
    <div class="admin-wrap">
      <div class="admin-header">
        <div>
          <h1 style="color:#1a3c34; margin:0;">All Table Bookings</h1>
          <p style="color:#666; margin:4px 0 0;">Live bookings ordered by microsecond timestamp</p>
        </div>
        <a href="reservation.html" class="btn-book-header">View Reservation Page</a>
      </div>

      <?php if ($flashMsg !== ''): ?>
        <div class="reservation-alert success" style="margin-bottom:16px;"><?= htmlspecialchars($flashMsg) ?></div>
      <?php endif; ?>

      <div style="overflow-x:auto;">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Phone</th>
              <th>IP</th>
              <th>Table</th>
              <th>Date</th>
              <th>Time</th>
              <th>Guests</th>
              <th>Type</th>
              <th>Remarks</th>
              <th>Microsecond Time</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($bookings)): ?>
              <tr><td colspan="13" style="text-align:center; padding:24px; color:#666;">No bookings recorded yet.</td></tr>
            <?php else: ?>
              <?php foreach ($bookings as $b): ?>
                <tr>
                  <td><strong><?= htmlspecialchars($b['booking_code']) ?></strong></td>
                  <td><?= htmlspecialchars($b['customer_name']) ?></td>
                  <td><?= htmlspecialchars($b['phone']) ?></td>
                  <td><?= htmlspecialchars($b['ip_address']) ?></td>
                  <td>Table <?= (int)$b['table_no'] ?></td>
                  <td><?= htmlspecialchars($b['booking_date']) ?></td>
                  <td><?= htmlspecialchars(substr($b['start_time'], 0, 5) . ' - ' . substr($b['end_time'], 0, 5)) ?></td>
                  <td><?= (int)$b['guests_count'] ?></td>
                  <td><?= htmlspecialchars(ucfirst($b['booking_type'])) ?></td>
                  <td><?= !empty($b['last_customer_remarks']) ? htmlspecialchars($b['last_customer_remarks']) : '<span style="color:#999;">—</span>' ?></td>
                  <td><code><?= htmlspecialchars($b['booked_at_micro']) ?></code></td>
                  <td>
                    <span class="badge badge-<?= htmlspecialchars($b['status']) ?>">
                      <?= htmlspecialchars($b['status']) ?>
                    </span>
                  </td>
                  <td>
                    <?php if ($b['status'] !== 'cancelled'): ?>
                      <form method="POST" action="admin.php" style="display:inline;" onsubmit="return confirm('Cancel this booking and free the table?');">
                        <input type="hidden" name="action" value="cancel">
                        <input type="hidden" name="booking_id" value="<?= (int)$b['id'] ?>">
                        <button type="submit" class="btn-cancel">Cancel</button>
                      </form>
                    <?php else: ?>
                      <span style="color:#999;">—</span>
                    <?php endif; ?>
                  </td>
                </tr>
              <?php endforeach; ?>
            <?php endif; ?>
          </tbody>
        </table>
      </div>
    </div>
  <?php endif; ?>
</body>
</html>
