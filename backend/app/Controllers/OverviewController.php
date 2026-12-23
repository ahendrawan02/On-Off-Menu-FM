<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use FoodMaster\Services\MandatoryModifierValidator;
use PDO;

class OverviewController extends ApiController {
    public function getOverview(): void {
        $db = Database::getConnection();
        $outletId = isset($_GET['outlet_id']) ? (int)$_GET['outlet_id'] : 0;

        // 1. Menu stats — count individual records (menu_items, not listings)
        $menuStatsSql = "
            SELECT
                COUNT(DISTINCT mi.id) as total_menu_items,
                SUM(CASE WHEN mi.aggregate_status = 'ON' THEN 1 ELSE 0 END) as menu_on,
                SUM(CASE WHEN mi.aggregate_status = 'OFF' THEN 1 ELSE 0 END) as menu_off,
                SUM(CASE WHEN mi.aggregate_status = 'PARTIAL' THEN 1 ELSE 0 END) as menu_partial
            FROM menu_items mi
        ";
        if ($outletId > 0) $menuStatsSql .= " WHERE mi.outlet_id = :outlet_id";
        $menuStatsStmt = $db->prepare($menuStatsSql);
        if ($outletId > 0) $menuStatsStmt->execute([':outlet_id' => $outletId]);
        else $menuStatsStmt->execute();
        $menuStats = $menuStatsStmt->fetch(PDO::FETCH_ASSOC);

        // 2. Variation stats — count individual modifier_options records
        $varStatsSql = "
            SELECT
                COUNT(DISTINCT mo.id) as total_variation_items,
                SUM(CASE WHEN mo.status = 'ON' THEN 1 ELSE 0 END) as variation_on,
                SUM(CASE WHEN mo.status = 'OFF' THEN 1 ELSE 0 END) as variation_off
            FROM modifier_options mo
            JOIN modifier_groups mg ON mg.id = mo.modifier_group_id
        ";
        if ($outletId > 0) $varStatsSql .= " WHERE mg.outlet_id = :outlet_id";
        $varStatsStmt = $db->prepare($varStatsSql);
        if ($outletId > 0) $varStatsStmt->execute([':outlet_id' => $outletId]);
        else $varStatsStmt->execute();
        $varStats = $varStatsStmt->fetch(PDO::FETCH_ASSOC);

        // Legacy combined stats for backward compatibility
        $stats = [
            'total_menus' => (int)$menuStats['total_menu_items'],
            'on_count'    => (int)$menuStats['menu_on'],
            'off_count'   => (int)$menuStats['menu_off'],
            'partial_count' => (int)$menuStats['menu_partial'],
        ];

        // 3. Outlet breakdown
        $outletStmt = $db->query("
            SELECT
                o.id, o.name, o.code, o.city, o.manager_name,
                o.resto_name, o.outlet_name, o.theme,
                COUNT(DISTINCT mi.id) as total_menus,
                SUM(CASE WHEN mi.aggregate_status = 'ON' THEN 1 ELSE 0 END) as on_menus,
                SUM(CASE WHEN mi.aggregate_status = 'OFF' THEN 1 ELSE 0 END) as off_menus,
                0 as partial_menus
            FROM outlets o
            LEFT JOIN menu_items mi ON mi.outlet_id = o.id
            GROUP BY o.id
            ORDER BY o.id ASC
        ");
        $outlets = $outletStmt->fetchAll(PDO::FETCH_ASSOC);

        // 4. Platform/Listing Breakdown — per platform code, count menu_items (not listings)
        $platformSql = "
            SELECT
                p.code,
                p.name,
                p.color,
                p.is_connected,
                COUNT(DISTINCT mpl.menu_item_id) as total_listings,
                SUM(CASE WHEN mpl.status = 'ON' THEN 1 ELSE 0 END) as on_listings,
                SUM(CASE WHEN mpl.status = 'OFF' THEN 1 ELSE 0 END) as off_listings
            FROM platforms p
            INNER JOIN menu_platform_listings mpl ON mpl.platform = p.code
        ";
        if ($outletId > 0) {
            $platformSql .= " INNER JOIN menu_items mi ON mpl.menu_item_id = mi.id WHERE mi.outlet_id = :outlet_id";
        }
        $platformSql .= " GROUP BY p.code ORDER BY p.code ASC";
        $platformStmt = $db->prepare($platformSql);
        if ($outletId > 0) $platformStmt->execute([':outlet_id' => $outletId]);
        else $platformStmt->execute();
        $platforms = $platformStmt->fetchAll(PDO::FETCH_ASSOC);

        // 5. Critical Warnings
        $warnings = MandatoryModifierValidator::validate();

        // 6. Recent Audit Logs
        $auditStmt = $db->query("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 5");
        $recentLogs = $auditStmt->fetchAll(PDO::FETCH_ASSOC);

        $this->success([
            'stats'       => $stats,
            'menu_stats'  => [
                'total' => (int)$menuStats['total_menu_items'],
                'on'    => (int)$menuStats['menu_on'],
                'off'   => (int)$menuStats['menu_off'],
            ],
            'variation_stats' => [
                'total' => (int)$varStats['total_variation_items'],
                'on'    => (int)$varStats['variation_on'],
                'off'   => (int)$varStats['variation_off'],
            ],
            'outlets'     => $outlets,
            'platforms'   => $platforms,
            'warnings'    => $warnings,
            'recent_logs' => $recentLogs,
            'last_sync'   => date('d M Y, H:i') . ' WIB'
        ]);
    }
}
