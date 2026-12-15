<?php
/**
 * Zaika Restaurant - PDO Database Connection & Shared Helpers
 */

declare(strict_types=1);

date_default_timezone_set('Asia/Karachi');

$DB_HOST = 'localhost';
$DB_NAME = 'zaika_db';
$DB_USER = 'root';
$DB_PASS = '';

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    if (php_sapi_name() !== 'cli' && !headers_sent()) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
    }
    echo json_encode([
        'success' => false,
        'message' => 'Database connection failed. Please ensure XAMPP MySQL is running and zaika_db is imported.',
    ]);
    exit;
}

/**
 * Resolve client IP from HTTP_X_FORWARDED_FOR or REMOTE_ADDR.
 */
function getClientIp(): string
{
    $candidates = [];
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        foreach (explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']) as $part) {
            $candidates[] = trim($part);
        }
    }
    if (!empty($_SERVER['REMOTE_ADDR'])) {
        $candidates[] = trim($_SERVER['REMOTE_ADDR']);
    }

    foreach ($candidates as $ip) {
        if (filter_var($ip, FILTER_VALIDATE_IP)) {
            return $ip;
        }
    }

    return '127.0.0.1';
}

/**
 * Send a JSON response and terminate.
 */
function jsonResponse(array $payload, int $statusCode = 200): void
{
    if (!headers_sent()) {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, max-age=0');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

/**
 * Normalize HH:MM or HH:MM:SS to HH:MM:SS.
 */
function normalizeTime(string $timeStr): ?string
{
    $timeStr = trim($timeStr);
    if (preg_match('/^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/', $timeStr, $m)) {
        return sprintf('%02d:%02d:%02d', (int)$m[1], (int)$m[2], isset($m[3]) ? (int)$m[3] : 0);
    }
    return null;
}

/**
 * Format HH:MM:SS into compact 12-hour label like "7 PM" or "7:30 PM".
 */
function formatShortTime(string $timeStr): string
{
    $ts = strtotime($timeStr);
    if ($ts === false) {
        return $timeStr;
    }
    $min = date('i', $ts);
    return $min === '00' ? date('g A', $ts) : date('g:i A', $ts);
}

/**
 * Ensure the 10 restaurant tables and 18 menu items are seeded if empty.
 */
function ensureSeeded(PDO $pdo): void
{
    $tableCount = (int)$pdo->query('SELECT COUNT(*) FROM tables')->fetchColumn();
    if ($tableCount === 0) {
        $stmt = $pdo->prepare(
            "INSERT INTO tables (id, table_no, seats, location, status) VALUES (?, ?, ?, ?, 'available')"
        );
        $defaultTables = [
            [1, 1, 2, 'Window Side'],
            [2, 2, 2, 'Window Side'],
            [3, 3, 4, 'Main Dining Hall'],
            [4, 4, 4, 'Main Dining Hall'],
            [5, 5, 4, 'Main Dining Hall'],
            [6, 6, 4, 'Garden View'],
            [7, 7, 6, 'Garden View'],
            [8, 8, 6, 'Family Lounge'],
            [9, 9, 8, 'Family Lounge'],
            [10, 10, 8, 'Royal Majlis'],
        ];
        foreach ($defaultTables as $t) {
            $stmt->execute($t);
        }
    }

    $menuCount = (int)$pdo->query('SELECT COUNT(*) FROM menu_items')->fetchColumn();
    if ($menuCount === 0) {
        $stmt = $pdo->prepare(
            'INSERT INTO menu_items (id, item_name, category, price, description, image) VALUES (?, ?, ?, ?, ?, ?)'
        );
        $defaultMenu = [
            [1, 'Chicken Tikka', 'Starters', 450, 'Spicy char-grilled quarter chicken seasoned with special Burns Road tikka masala.', 'images/tikka.jfif'],
            [2, 'Malai Boti', 'Starters', 800, 'Tender chicken cubes marinated in creamy spices and grilled to smoky perfection.', 'images/bbq.jfif'],
            [3, 'Seekh Kabab (4 pcs)', 'Starters', 600, 'Juicy minced beef skewers seasoned with roasted coriander, mint, and flame-grilled.', 'images/kabab.jfif'],
            [4, 'Garlic Naan & Chutney', 'Starters', 180, 'Oven-baked tandoori naan brushed with roasted garlic butter and mint raita.', 'images/garlic.jpg'],
            [5, 'Crispy Daal Samosa', 'Starters', 250, 'Golden crispy pastry triangles stuffed with spiced lentils and fresh herbs.', 'images/daal.jfif'],
            [6, 'Desi Mixed Platter', 'Starters', 950, 'Assorted starter platter of tikka bites, seekh kabab, and crispy snacks.', 'images/mixed.jfif'],
            [7, 'Chicken Biryani', 'Main Course', 450, 'Aromatic basmati rice cooked with traditional Karachi spices and tender chicken.', 'images/chicken biryani.jpg'],
            [8, 'Beef Biryani', 'Main Course', 550, 'Traditional beef biryani layered with fragrant rice, saffron, and rich spices.', 'images/beef biryani.jfif'],
            [9, 'Special ZAIKA Biryani', 'Main Course', 650, 'Our signature biryani prepared with premium ingredients and house masala.', 'images/special.jfif'],
            [10, 'Chicken Karahi', 'Main Course', 1100, 'Freshly wok-cooked tender chicken with ginger, fresh tomatoes, and green chillies.', 'images/karahi gost.jpg'],
            [11, 'Mutton Karahi', 'Main Course', 1800, 'Authentic desi ghee mutton karahi simmered slowly with crushed coriander and spices.', 'images/mutton karahi.jfif'],
            [12, 'Zaika BBQ Platter', 'Main Course', 2400, 'Grand platter of Chicken Tikka, Malai Boti, Seekh Kabab, and White Karahi.', 'images/platter bbq.jfif'],
            [13, 'Fresh Lime Soda', 'Desserts & Drinks', 150, 'Chilled sparkling soda mixed with fresh Karachi lime juice, mint, and black salt.', 'images/lime.jfif'],
            [14, 'Sindhri Mango Juice', 'Desserts & Drinks', 200, 'Sweet, thick, chilled pulpy juice prepared from authentic Sindhri mangoes.', 'images/mango.jfif'],
            [15, 'Chilled Cold Drink', 'Desserts & Drinks', 100, 'Ice-cold refreshing sodas served in chilled glasses.', 'images/cola.jfif'],
            [16, 'Sweet Mango Lassi', 'Desserts & Drinks', 280, 'Creamy yogurt lassi whipped with sweet mango pulp and cardamom.', 'images/lassi.jfif'],
            [17, 'Shahi Desi Sweet', 'Desserts & Drinks', 350, 'Traditional rich cardamom milk dessert topped with crushed pistachios.', 'images/desi.jfif'],
            [18, 'Mint Margarita', 'Desserts & Drinks', 250, 'Refreshing crushed ice blend of fresh mint leaves, lime, and soda.', 'images/lime.jfif'],
        ];
        foreach ($defaultMenu as $m) {
            $stmt->execute($m);
        }
    }
}
