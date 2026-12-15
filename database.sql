-- Zaika Restaurant Database Schema (XAMPP / MySQL)
CREATE DATABASE IF NOT EXISTS `zaika_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `zaika_db`;

-- 1. Restaurant Tables (10 tables)
CREATE TABLE IF NOT EXISTS `tables` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `table_no` INT UNSIGNED NOT NULL,
  `seats` INT UNSIGNED NOT NULL,
  `location` VARCHAR(100) NOT NULL,
  `status` ENUM('available', 'booked', 'reserved') NOT NULL DEFAULT 'available',
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_table_no` (`table_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `tables` (`id`, `table_no`, `seats`, `location`, `status`) VALUES
  (1, 1, 2, 'Window Side', 'available'),
  (2, 2, 2, 'Window Side', 'available'),
  (3, 3, 4, 'Main Dining Hall', 'available'),
  (4, 4, 4, 'Main Dining Hall', 'available'),
  (5, 5, 4, 'Main Dining Hall', 'available'),
  (6, 6, 4, 'Garden View', 'available'),
  (7, 7, 6, 'Garden View', 'available'),
  (8, 8, 6, 'Family Lounge', 'available'),
  (9, 9, 8, 'Family Lounge', 'available'),
  (10, 10, 8, 'Royal Majlis', 'available')
ON DUPLICATE KEY UPDATE
  `seats` = VALUES(`seats`),
  `location` = VALUES(`location`);

-- 2. Bookings
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `booking_code` VARCHAR(24) NOT NULL,
  `table_id` INT UNSIGNED NOT NULL,
  `customer_name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(30) NOT NULL,
  `email` VARCHAR(150) DEFAULT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `booking_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `guests_count` INT UNSIGNED NOT NULL DEFAULT 2,
  `booking_type` VARCHAR(20) NOT NULL DEFAULT 'normal',
  `last_customer_remarks` TEXT DEFAULT NULL,
  `booked_at_micro` DATETIME(6) NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'confirmed',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_booking` (`table_id`, `booking_date`, `start_time`),
  KEY `idx_bookings_date_time` (`booking_date`, `start_time`, `end_time`, `status`),
  KEY `idx_bookings_ip_date` (`ip_address`, `booking_date`),
  CONSTRAINT `fk_bookings_table` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. IP Logs (1 booking per IP per day)
CREATE TABLE IF NOT EXISTS `ip_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ip_address` VARCHAR(45) NOT NULL,
  `booking_date` DATE NOT NULL,
  `booking_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_ip_date` (`ip_address`, `booking_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Menu Items (3 categories, 6 items each)
CREATE TABLE IF NOT EXISTS `menu_items` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `item_name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(50) NOT NULL,
  `price` INT UNSIGNED NOT NULL,
  `description` TEXT NOT NULL,
  `image` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_menu_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `menu_items` (`id`, `item_name`, `category`, `price`, `description`, `image`) VALUES
  -- Starters (6 items)
  (1, 'Chicken Tikka', 'Starters', 450, 'Spicy char-grilled quarter chicken seasoned with special Burns Road tikka masala.', 'images/tikka.jfif'),
  (2, 'Malai Boti', 'Starters', 800, 'Tender chicken cubes marinated in creamy spices and grilled to smoky perfection.', 'images/bbq.jfif'),
  (3, 'Seekh Kabab (4 pcs)', 'Starters', 600, 'Juicy minced beef skewers seasoned with roasted coriander, mint, and flame-grilled.', 'images/kabab.jfif'),
  (4, 'Garlic Naan & Chutney', 'Starters', 180, 'Oven-baked tandoori naan brushed with roasted garlic butter and mint raita.', 'images/garlic.jpg'),
  (5, 'Crispy Daal Samosa', 'Starters', 250, 'Golden crispy pastry triangles stuffed with spiced lentils and fresh herbs.', 'images/daal.jfif'),
  (6, 'Desi Mixed Platter', 'Starters', 950, 'Assorted starter platter of tikka bites, seekh kabab, and crispy snacks.', 'images/mixed.jfif'),

  -- Main Course (6 items)
  (7, 'Chicken Biryani', 'Main Course', 450, 'Aromatic basmati rice cooked with traditional Karachi spices and tender chicken.', 'images/chicken biryani.jpg'),
  (8, 'Beef Biryani', 'Main Course', 550, 'Traditional beef biryani layered with fragrant rice, saffron, and rich spices.', 'images/beef biryani.jfif'),
  (9, 'Special ZAIKA Biryani', 'Main Course', 650, 'Our signature biryani prepared with premium ingredients and house masala.', 'images/special.jfif'),
  (10, 'Chicken Karahi', 'Main Course', 1100, 'Freshly wok-cooked tender chicken with ginger, fresh tomatoes, and green chillies.', 'images/karahi gost.jpg'),
  (11, 'Mutton Karahi', 'Main Course', 1800, 'Authentic desi ghee mutton karahi simmered slowly with crushed coriander and spices.', 'images/mutton karahi.jfif'),
  (12, 'Zaika BBQ Platter', 'Main Course', 2400, 'Grand platter of Chicken Tikka, Malai Boti, Seekh Kabab, and White Karahi.', 'images/platter bbq.jfif'),

  -- Desserts & Drinks (6 items)
  (13, 'Fresh Lime Soda', 'Desserts & Drinks', 150, 'Chilled sparkling soda mixed with fresh Karachi lime juice, mint, and black salt.', 'images/lime.jfif'),
  (14, 'Sindhri Mango Juice', 'Desserts & Drinks', 200, 'Sweet, thick, chilled pulpy juice prepared from authentic Sindhri mangoes.', 'images/mango.jfif'),
  (15, 'Chilled Cold Drink', 'Desserts & Drinks', 100, 'Ice-cold refreshing sodas served in chilled glasses.', 'images/cola.jfif'),
  (16, 'Sweet Mango Lassi', 'Desserts & Drinks', 280, 'Creamy yogurt lassi whipped with sweet mango pulp and cardamom.', 'images/lassi.jfif'),
  (17, 'Shahi Desi Sweet', 'Desserts & Drinks', 350, 'Traditional rich cardamom milk dessert topped with crushed pistachios.', 'images/desi.jfif'),
  (18, 'Mint Margarita', 'Desserts & Drinks', 250, 'Refreshing crushed ice blend of fresh mint leaves, lime, and soda.', 'images/lime.jfif')
ON DUPLICATE KEY UPDATE
  `item_name` = VALUES(`item_name`),
  `category` = VALUES(`category`),
  `price` = VALUES(`price`),
  `description` = VALUES(`description`),
  `image` = VALUES(`image`);
