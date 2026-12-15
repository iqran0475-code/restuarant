<?php
/**
 * Zaika Restaurant - Get Menu API (GET)
 * Fetches menu items from MySQL via db.php, grouped by the 3 categories:
 * 1) Starters, 2) Main Course, 3) Desserts & Drinks
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    jsonResponse(['success' => false, 'message' => 'Method not allowed. Use GET.'], 405);
}

$categories = ['Starters', 'Main Course', 'Desserts & Drinks'];
$categoryFilter = trim((string)($_GET['category'] ?? ''));

try {
    ensureSeeded($pdo);

    if ($categoryFilter !== '') {
        $stmt = $pdo->prepare(
            'SELECT id, item_name, category, price, description, image
             FROM menu_items
             WHERE category = ?
             ORDER BY id ASC'
        );
        $stmt->execute([$categoryFilter]);
        $items = $stmt->fetchAll();

        jsonResponse([
            'success' => true,
            'category' => $categoryFilter,
            'items' => $items,
        ]);
    }

    $stmt = $pdo->query(
        'SELECT id, item_name, category, price, description, image
         FROM menu_items
         ORDER BY FIELD(category, "Starters", "Main Course", "Desserts & Drinks"), id ASC'
    );
    $allItems = $stmt->fetchAll();

    $grouped = [
        'Starters' => [],
        'Main Course' => [],
        'Desserts & Drinks' => [],
    ];
    foreach ($allItems as $item) {
        $cat = $item['category'];
        if (!isset($grouped[$cat])) {
            $grouped[$cat] = [];
        }
        $grouped[$cat][] = $item;
    }

    jsonResponse([
        'success' => true,
        'categories' => $categories,
        'grouped' => $grouped,
        'items' => $allItems,
    ]);
} catch (PDOException $e) {
    jsonResponse(['success' => false, 'message' => 'Failed to load menu items from database.'], 500);
}
