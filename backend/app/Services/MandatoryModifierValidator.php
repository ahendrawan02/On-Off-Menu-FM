<?php
namespace FoodMaster\Services;

use FoodMaster\Config\Database;
use PDO;

class MandatoryModifierValidator {
    /**
     * Checks if any mandatory modifier group has all options OFF.
     * Returns an array of warnings with affected menus and modifier details.
     */
    public static function validate(int $outletId = 0): array {
        $db = Database::getConnection();

        $query = "
            SELECT 
                mg.id as group_id,
                mg.name as group_name,
                mg.is_mandatory,
                mg.outlet_id,
                o.name as outlet_name,
                COUNT(mo.id) as total_options,
                SUM(CASE WHEN mo.status = 'ON' THEN 1 ELSE 0 END) as active_options
            FROM modifier_groups mg
            JOIN outlets o ON mg.outlet_id = o.id
            LEFT JOIN modifier_options mo ON mo.modifier_group_id = mg.id
            WHERE mg.is_mandatory = 1
        ";

        if ($outletId > 0) {
            $query .= " AND mg.outlet_id = :outlet_id";
        }

        $query .= " GROUP BY mg.id HAVING total_options > 0 AND active_options = 0";

        $stmt = $db->prepare($query);
        if ($outletId > 0) {
            $stmt->execute([':outlet_id' => $outletId]);
        } else {
            $stmt->execute();
        }

        $brokenGroups = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $warnings = [];

        foreach ($brokenGroups as $group) {
            // Find all connected menus that are currently ON
            $menuStmt = $db->prepare("
                SELECT mi.id, mi.name, mi.aggregate_status
                FROM menu_items mi
                JOIN menu_modifier_relations mmr ON mmr.menu_item_id = mi.id
                WHERE mmr.modifier_group_id = :group_id
            ");
            $menuStmt->execute([':group_id' => $group['group_id']]);
            $affectedMenus = $menuStmt->fetchAll(PDO::FETCH_ASSOC);

            $menuNames = array_map(fn($m) => $m['name'], $affectedMenus);
            $menuList = !empty($menuNames) ? implode(', ', $menuNames) : 'menu terkait';

            $warnings[] = [
                'group_id' => (int)$group['group_id'],
                'group_name' => $group['group_name'],
                'outlet_id' => (int)$group['outlet_id'],
                'outlet_name' => $group['outlet_name'],
                'severity' => 'CRITICAL',
                'message' => "Grup <strong>\"{$group['group_name']}\"</strong> ini adalah <strong>modifier wajib</strong>. Jika seluruh variasinya dimatikan, maka menu yang wajib memilih modifier ini (<strong>{$menuList}</strong>) otomatis ikut mati dan tidak dapat dipesan di aplikasi OFD.",
                'affected_menus' => $affectedMenus,
                'total_affected' => count($affectedMenus),
            ];
        }

        return $warnings;
    }
}
