<?php
// Database migration & seeder runner for FoodMaster

$dbFile = __DIR__ . '/foodmaster.sqlite';

echo "Initializing FoodMaster SQLite Database...\n";
echo "Target DB: {$dbFile}\n";

if (file_exists($dbFile)) {
    unlink($dbFile);
    echo "Removed existing database file.\n";
}

try {
    $pdo = new PDO("sqlite:{$dbFile}");
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    echo "Applying schema.sql...\n";
    $schemaSql = file_get_contents(__DIR__ . '/schema.sql');
    $pdo->exec($schemaSql);
    echo "Schema created successfully.\n";

    echo "Applying seed.sql...\n";
    $seedSql = file_get_contents(__DIR__ . '/seed.sql');
    $pdo->exec($seedSql);
    echo "Seed data inserted successfully.\n";

    // Quick verification
    $tables = ['outlets', 'platforms', 'menu_items', 'menu_platform_listings', 'modifier_groups', 'modifier_options', 'staff_users', 'audit_logs', 'offline_price_sessions'];
    echo "\nVerification of row counts:\n";
    foreach ($tables as $table) {
        $stmt = $pdo->query("SELECT count(*) as count FROM {$table}");
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        echo "- {$table}: {$row['count']} rows\n";
    }

    echo "\nDatabase initialized successfully!\n";
} catch (PDOException $e) {
    echo "Error initializing database: " . $e->getMessage() . "\n";
    exit(1);
}
