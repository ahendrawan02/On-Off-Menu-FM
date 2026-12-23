<?php
// FoodMaster Unified Router & API Server
// Compatible with PHP 8.4 built-in server & Laravel Herd

// 1. Autoloader for backend classes
spl_autoload_register(function ($class) {
    $prefix = 'FoodMaster\\';
    $baseDir = __DIR__ . '/app/';

    $len = strlen($prefix);
    if (strncmp($prefix, $class, $len) !== 0) {
        return;
    }

    $relativeClass = substr($class, $len);
    $file = $baseDir . str_replace('\\', '/', $relativeClass) . '.php';

    if (file_exists($file)) {
        require $file;
    }
});

// 2. CORS and Pre-flight handling
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Cache-Control: no-store, no-cache, must-revalidate, max-age=0");
header("Pragma: no-cache");
header("Expires: 0");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'];

// 3. API Route Dispatcher
if (str_starts_with($uri, '/api/')) {
    header("Content-Type: application/json; charset=utf-8");

    // Overview
    if ($uri === '/api/overview' && $method === 'GET') {
        (new FoodMaster\Controllers\OverviewController())->getOverview();
        exit;
    }

    // Outlets
    if ($uri === '/api/outlets' && $method === 'GET') {
        $db = FoodMaster\Config\Database::getConnection();
        $stmt = $db->query("SELECT * FROM outlets ORDER BY id ASC");
        echo json_encode(['success' => true, 'outlets' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    // Platforms
    if ($uri === '/api/platforms' && $method === 'GET') {
        $db = FoodMaster\Config\Database::getConnection();
        $stmt = $db->query("SELECT code, name, color FROM platforms ORDER BY name ASC");
        echo json_encode(['success' => true, 'platforms' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
        exit;
    }

    // Menu Monitoring
    if ($uri === '/api/menus' && $method === 'GET') {
        (new FoodMaster\Controllers\MenuController())->listMenus();
        exit;
    }

    if ($uri === '/api/menu-discrepancies' && $method === 'GET') {
        (new FoodMaster\Controllers\MenuController())->listDiscrepancies();
        exit;
    }

    if (preg_match('#^/api/menus/(\d+)/toggle$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\MenuController())->toggleMenu((int)$matches[1]);
        exit;
    }

    if ($uri === '/api/menus/bulk-toggle' && $method === 'POST') {
        (new FoodMaster\Controllers\MenuController())->bulkToggle();
        exit;
    }

    if (preg_match('#^/api/menus/(\d+)/listings$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\MenuController())->addListing((int)$matches[1]);
        exit;
    }

    if (preg_match('#^/api/menus/(\d+)/listings/([^/]+)$#', $uri, $matches) && $method === 'DELETE') {
        (new FoodMaster\Controllers\MenuController())->deleteListing((int)$matches[1], $matches[2]);
        exit;
    }

    // Modifier Monitoring
    if ($uri === '/api/modifiers' && $method === 'GET') {
        (new FoodMaster\Controllers\ModifierController())->listModifiers();
        exit;
    }

    if (preg_match('#^/api/modifiers/options/(\d+)/toggle$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\ModifierController())->toggleOption((int)$matches[1]);
        exit;
    }

    // Audit Logs
    if ($uri === '/api/audit-logs' && $method === 'GET') {
        (new FoodMaster\Controllers\AuditLogController())->listLogs();
        exit;
    }

    // Staff Management
    if ($uri === '/api/staff' && $method === 'GET') {
        (new FoodMaster\Controllers\StaffController())->listStaff();
        exit;
    }

    if ($uri === '/api/staff' && $method === 'POST') {
        (new FoodMaster\Controllers\StaffController())->createStaff();
        exit;
    }

    if (preg_match('#^/api/staff/(\d+)/revoke$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\StaffController())->revokeAccess((int)$matches[1]);
        exit;
    }

    if (preg_match('#^/api/staff/(\d+)/restore$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\StaffController())->restoreAccess((int)$matches[1]);
        exit;
    }

    // Groups — must be before the /{id} pattern
    if ($uri === '/api/groups' && $method === 'GET') {
        (new FoodMaster\Controllers\GroupController())->listGroups();
        exit;
    }
    if ($uri === '/api/groups' && $method === 'POST') {
        (new FoodMaster\Controllers\GroupController())->createGroup();
        exit;
    }
    if ($uri === '/api/groups/auto-sync' && $method === 'POST') {
        (new FoodMaster\Controllers\GroupController())->syncAutoGroups();
        exit;
    }
    if (preg_match('#^/api/groups/(\d+)$#', $uri, $matches) && $method === 'PUT') {
        (new FoodMaster\Controllers\GroupController())->updateGroup((int)$matches[1]);
        exit;
    }
    if (preg_match('#^/api/groups/(\d+)$#', $uri, $matches) && $method === 'DELETE') {
        (new FoodMaster\Controllers\GroupController())->deleteGroup((int)$matches[1]);
        exit;
    }
    if (preg_match('#^/api/groups/(\d+)/members$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\GroupController())->addMember((int)$matches[1]);
        exit;
    }
    if (preg_match('#^/api/groups/(\d+)/members/(\d+)$#', $uri, $matches) && $method === 'DELETE') {
        (new FoodMaster\Controllers\GroupController())->removeMember((int)$matches[1], (int)$matches[2]);
        exit;
    }
    if (preg_match('#^/api/groups/(\d+)/toggle$#', $uri, $matches) && $method === 'POST') {
        (new FoodMaster\Controllers\GroupController())->toggleGroup((int)$matches[1]);
        exit;
    }

    // Settings
    if ($uri === '/api/settings' && $method === 'GET') {
        (new FoodMaster\Controllers\SettingsController())->getSettings();
        exit;
    }

    if ($uri === '/api/settings' && $method === 'POST') {
        (new FoodMaster\Controllers\SettingsController())->updateSettings();
        exit;
    }

    // Mobile Offline Pricing Flow (Screens 1 to 5)
    if ($uri === '/api/offline-price/session' && $method === 'GET') {
        (new FoodMaster\Controllers\OfflinePriceController())->getSession();
        exit;
    }

    if ($uri === '/api/offline-price/save-draft' && $method === 'POST') {
        (new FoodMaster\Controllers\OfflinePriceController())->saveDraft();
        exit;
    }

    if ($uri === '/api/offline-price/submit' && $method === 'POST') {
        (new FoodMaster\Controllers\OfflinePriceController())->submitPrices();
        exit;
    }

    if ($uri === '/api/offline-price/pdf-summary' && $method === 'GET') {
        (new FoodMaster\Controllers\OfflinePriceController())->downloadPdfSummary();
        exit;
    }

    // If no API matched
    http_response_code(404);
    echo json_encode(['success' => false, 'error' => "Endpoint API {$uri} [{$method}] tidak ditemukan."]);
    exit;
}

// 4. Static File Server for frontend UI/UX
$projectRoot = dirname(__DIR__);
$filePath = $projectRoot . ($uri === '/' ? '/index.html' : $uri);

if (file_exists($filePath) && !is_dir($filePath)) {
    // Serve file with correct MIME type
    $ext = pathinfo($filePath, PATHINFO_EXTENSION);
    $mimeTypes = [
        'html' => 'text/html; charset=utf-8',
        'css'  => 'text/css; charset=utf-8',
        'js'   => 'application/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'png'  => 'image/png',
        'jpg'  => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'webp' => 'image/webp',
        'svg'  => 'image/svg+xml',
        'ico'  => 'image/x-icon',
        'woff' => 'font/woff',
        'woff2'=> 'font/woff2',
        'ttf'  => 'font/ttf',
    ];

    if (isset($mimeTypes[$ext])) {
        header("Content-Type: {$mimeTypes[$ext]}");
    }
    readfile($filePath);
    exit;
}

// 404 for missing static files
http_response_code(404);
echo "404 Not Found: " . htmlspecialchars($uri);
