<?php
/**
 * One-time Database Setup Script
 * Run once: http://localhost/content/api/setup.php
 */
header('Content-Type: text/html; charset=utf-8');

// Credentials come from config.php (not committed)
require_once __DIR__ . '/config.php';
$host = DB_HOST;
$user = DB_USER;
$pass = DB_PASS;

echo "<h2>Content Tracker — Database Setup</h2>";
echo "<pre>";

try {
    // Connect without database
    $pdo = new PDO("mysql:host=$host;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);

    // Create database
    $pdo->exec("CREATE DATABASE IF NOT EXISTS content_tracking CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    echo "✅ Database 'content_tracking' created\n";

    $pdo->exec("USE content_tracking");

    // Create tables
    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        display_name VARCHAR(200) NOT NULL,
        email VARCHAR(200) DEFAULT NULL,
        role ENUM('creator', 'tester', 'admin') NOT NULL DEFAULT 'creator',
        avatar VARCHAR(500) DEFAULT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB");
    echo "✅ Table 'users' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS plants (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB");
    echo "✅ Table 'plants' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        plant_id INT NOT NULL,
        name VARCHAR(200) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (plant_id) REFERENCES plants(id) ON DELETE CASCADE
    ) ENGINE=InnoDB");
    echo "✅ Table 'products' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS pages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        platform VARCHAR(100) DEFAULT NULL,
        url VARCHAR(500) DEFAULT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB");
    echo "✅ Table 'pages' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS contents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        creator_id INT NOT NULL,
        work_type ENUM('image', 'video') NOT NULL,
        content_type VARCHAR(100) NOT NULL,
        plant_id INT DEFAULT NULL,
        product_id INT DEFAULT NULL,
        auto_name VARCHAR(500) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        file_type VARCHAR(50) NOT NULL,
        file_size BIGINT DEFAULT 0,
        thumbnail_path VARCHAR(500) DEFAULT NULL,
        view_count INT NOT NULL DEFAULT 0,
        status ENUM('available', 'testing', 'completed') NOT NULL DEFAULT 'available',
        ai_score TINYINT DEFAULT NULL,
        ai_insight TEXT DEFAULT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (creator_id) REFERENCES users(id),
        FOREIGN KEY (plant_id) REFERENCES plants(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    ) ENGINE=InnoDB");
    echo "✅ Table 'contents' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS tests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        content_id INT NOT NULL,
        tester_id INT NOT NULL,
        page_id INT NOT NULL,
        test_days INT NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        status ENUM('active', 'completed', 'stopped') NOT NULL DEFAULT 'active',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (content_id) REFERENCES contents(id),
        FOREIGN KEY (tester_id) REFERENCES users(id),
        FOREIGN KEY (page_id) REFERENCES pages(id)
    ) ENGINE=InnoDB");
    echo "✅ Table 'tests' created\n";

    $pdo->exec("CREATE TABLE IF NOT EXISTS test_results (
        id INT AUTO_INCREMENT PRIMARY KEY,
        test_id INT NOT NULL UNIQUE,
        ad_spend DECIMAL(12,2) NOT NULL DEFAULT 0,
        impressions INT NOT NULL DEFAULT 0,
        leads INT NOT NULL DEFAULT 0,
        orders INT NOT NULL DEFAULT 0,
        revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE
    ) ENGINE=InnoDB");
    echo "✅ Table 'test_results' created\n";

    // Seed Users with bcrypt passwords
    $adminHash = password_hash('1234', PASSWORD_DEFAULT);
    $creatorHash = password_hash('1234', PASSWORD_DEFAULT);
    $testerHash = password_hash('1234', PASSWORD_DEFAULT);

    $stmt = $pdo->prepare("INSERT IGNORE INTO users (username, password_hash, display_name, role) VALUES (?, ?, ?, ?)");
    $stmt->execute(['admin', $adminHash, 'ผู้ดูแลระบบ', 'admin']);
    $stmt->execute(['creator1', $creatorHash, 'ผู้สร้าง 1', 'creator']);
    $stmt->execute(['tester1', $testerHash, 'ผู้ทดสอบ 1', 'tester']);
    echo "✅ Seed users created (password: 1234)\n";

    // Seed Plants
    $stmt = $pdo->prepare("INSERT IGNORE INTO plants (id, name) VALUES (?, ?)");
    $plantData = [[1,'ข้าว'],[2,'อ้อย'],[3,'มันสำปะหลัง'],[4,'ข้าวโพด'],[5,'ยางพารา'],[6,'ปาล์มน้ำมัน']];
    foreach ($plantData as $p) { $stmt->execute($p); }
    echo "✅ Seed plants created (6 items)\n";

    // Seed Products
    $stmt = $pdo->prepare("INSERT IGNORE INTO products (id, plant_id, name) VALUES (?, ?, ?)");
    $productData = [
        [1, 1, 'ปุ๋ยนาข้าว สูตร 1'], [2, 1, 'ยาป้องกันโรคข้าว'],
        [3, 2, 'ปุ๋ยอ้อย สูตรเร่งโต'], [4, 3, 'ปุ๋ยมันสำปะหลัง'],
        [5, 4, 'ยากำจัดหนอนข้าวโพด'], [6, 5, 'ปุ๋ยยางพารา สูตรเร่งน้ำยาง'],
    ];
    foreach ($productData as $p) { $stmt->execute($p); }
    echo "✅ Seed products created (6 items)\n";

    // Seed Pages
    $stmt = $pdo->prepare("INSERT IGNORE INTO pages (id, name, platform) VALUES (?, ?, ?)");
    $pageData = [
        [1, 'เพจหลัก - Facebook', 'Facebook'],
        [2, 'เพจโปรโมชั่น - Facebook', 'Facebook'],
        [3, 'TikTok Official', 'TikTok'],
        [4, 'YouTube Channel', 'YouTube'],
    ];
    foreach ($pageData as $p) { $stmt->execute($p); }
    echo "✅ Seed pages created (4 items)\n";

    echo "\n🎉 Setup complete! You can now login at the app.\n";
    echo "\n📋 User accounts:\n";
    echo "   admin    / 1234  (Admin)\n";
    echo "   creator1 / 1234  (Creator)\n";
    echo "   tester1  / 1234  (Tester)\n";

} catch (PDOException $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}

echo "</pre>";
