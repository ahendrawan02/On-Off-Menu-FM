<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use FoodMaster\Services\AuditLoggerService;
use FoodMaster\Services\WhatsAppNotificationService;
use FoodMaster\Services\MandatoryModifierValidator;
use PDO;

class ModifierController extends ApiController {
    public function listModifiers(): void {
        $db = Database::getConnection();

        $outletId = isset($_GET['outlet_id']) && is_numeric($_GET['outlet_id']) ? (int)$_GET['outlet_id'] : 0;
        $search = trim($_GET['search'] ?? '');
        $platformFilter = strtolower(trim($_GET['platform'] ?? 'all'));

        $sql = "
            SELECT mg.*, o.name as outlet_name, o.code as outlet_code
            FROM modifier_groups mg
            JOIN outlets o ON mg.outlet_id = o.id
            WHERE 1=1
        ";
        $params = [];

        if ($outletId > 0) {
            $sql .= " AND mg.outlet_id = :outlet_id";
            $params[':outlet_id'] = $outletId;
        }

        $sql .= " ORDER BY mg.id ASC";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $resultGroups = [];
        foreach ($groups as $group) {
            // Options
            $optSql = "SELECT * FROM modifier_options WHERE modifier_group_id = :group_id";
            if (!empty($search)) {
                $optSql .= " AND LOWER(name) LIKE :search";
            }
            $optStmt = $db->prepare($optSql);
            $optParams = [':group_id' => $group['id']];
            if (!empty($search)) {
                $optParams[':search'] = '%' . strtolower($search) . '%';
            }
            $optStmt->execute($optParams);
            $rawOptions = $optStmt->fetchAll(PDO::FETCH_ASSOC);

            // Fetch listings for each option
            $filteredOptions = [];
            $groupPlatforms = [];

            foreach ($rawOptions as $opt) {
                $listingStmt = $db->prepare("
                    SELECT mopl.platform, mopl.status, mopl.desired_status, mopl.price, mopl.fake_price, mopl.last_sync_at, mopl.error_detail, mopl.custom_name,
                           COALESCE(p.name, mopl.platform) as platform_name,
                           COALESCE(p.color, '#64748B') as platform_color
                    FROM modifier_option_platform_listings mopl
                    LEFT JOIN platforms p ON mopl.platform = p.code
                    WHERE mopl.modifier_option_id = :opt_id
                    ORDER BY mopl.platform ASC
                ");
                $listingStmt->execute([':opt_id' => $opt['id']]);
                $listings = $listingStmt->fetchAll(PDO::FETCH_ASSOC);

                // Collect platforms
                $optPlatforms = array_column($listings, 'platform');
                foreach ($optPlatforms as $p) {
                    if (!in_array($p, $groupPlatforms)) {
                        $groupPlatforms[] = $p;
                    }
                }

                // If platform filter is active, check if option exists on that platform
                if (!empty($platformFilter) && $platformFilter !== 'all') {
                    $hasPlat = false;
                    foreach ($listings as $l) {
                        if ($l['platform'] === $platformFilter) {
                            $hasPlat = true;
                            // Reflect this platform's status and custom_name on the option level
                            $opt['platform_status'] = $l['status'];
                            $opt['platform_custom_name'] = $l['custom_name'];
                            $opt['platform_price'] = $l['price'];
                            break;
                        }
                    }
                    if (!$hasPlat) {
                        continue; // Exclude option not present on this platform
                    }
                }

                // Determine option's platform summary badge
                $hasGo = false;
                $hasGrab = false;
                $hasShopee = false;
                foreach ($optPlatforms as $p) {
                    if (str_starts_with($p, 'gofood')) $hasGo = true;
                    if (str_starts_with($p, 'grabfood')) $hasGrab = true;
                    if (str_starts_with($p, 'shopeefood')) $hasShopee = true;
                }

                if ($hasGo && $hasGrab && $hasShopee) {
                    $opt['platform_badge'] = 'Go/Grab/Shopee';
                    $opt['platform_badge_type'] = 'multi';
                } elseif ($hasGo && $hasGrab) {
                    $opt['platform_badge'] = 'Go/Grab';
                    $opt['platform_badge_type'] = 'gograb';
                } elseif ($hasGrab && $hasShopee) {
                    $opt['platform_badge'] = 'Grab/Shopee';
                    $opt['platform_badge_type'] = 'grabshopee';
                } elseif ($hasGo && $hasShopee) {
                    $opt['platform_badge'] = 'Go/Shopee';
                    $opt['platform_badge_type'] = 'goshopee';
                } elseif ($hasGo) {
                    $opt['platform_badge'] = 'Go';
                    $opt['platform_badge_type'] = 'gofood';
                } elseif ($hasGrab) {
                    $opt['platform_badge'] = 'Grab';
                    $opt['platform_badge_type'] = 'grabfood';
                } elseif ($hasShopee) {
                    $opt['platform_badge'] = 'Shopee';
                    $opt['platform_badge_type'] = 'shopeefood';
                } else {
                    $opt['platform_badge'] = 'Multisaluran';
                    $opt['platform_badge_type'] = 'multi';
                }

                // Aggregate status of option across listings
                $onCount = 0;
                foreach ($listings as $l) {
                    if ($l['status'] === 'ON') $onCount++;
                }
                if ($onCount === count($listings) && count($listings) > 0) {
                    $opt['aggregate_status'] = 'ON';
                } elseif ($onCount === 0) {
                    $opt['aggregate_status'] = 'OFF';
                } else {
                    $opt['aggregate_status'] = 'PARTIAL';
                }

                $opt['listings'] = $listings;
                $filteredOptions[] = $opt;
            }

            // If platform filter is active and no options match, skip group
            if (!empty($platformFilter) && $platformFilter !== 'all' && count($filteredOptions) === 0) {
                continue;
            }

            // Connected menus (Shared Modifier Impact - PRD 10.3)
            $menuStmt = $db->prepare("
                SELECT mi.id, mi.name, mi.aggregate_status
                FROM menu_items mi
                JOIN menu_modifier_relations mmr ON mmr.menu_item_id = mi.id
                WHERE mmr.modifier_group_id = :group_id
            ");
            $menuStmt->execute([':group_id' => $group['id']]);
            $connectedMenus = $menuStmt->fetchAll(PDO::FETCH_ASSOC);

            // Group platform summary badge
            $grpHasGo = false;
            $grpHasGrab = false;
            $grpHasShopee = false;
            foreach ($groupPlatforms as $p) {
                if (str_starts_with($p, 'gofood')) $grpHasGo = true;
                if (str_starts_with($p, 'grabfood')) $grpHasGrab = true;
                if (str_starts_with($p, 'shopeefood')) $grpHasShopee = true;
            }

            if ($grpHasGo && $grpHasGrab && $grpHasShopee) {
                $group['platform_badge'] = 'Go/Grab/Shopee';
                $group['platform_badge_type'] = 'multi';
            } elseif ($grpHasGo && $grpHasGrab) {
                $group['platform_badge'] = 'Go/Grab';
                $group['platform_badge_type'] = 'gograb';
            } elseif ($grpHasGrab && $grpHasShopee) {
                $group['platform_badge'] = 'Grab/Shopee';
                $group['platform_badge_type'] = 'grabshopee';
            } elseif ($grpHasGo && $grpHasShopee) {
                $group['platform_badge'] = 'Go/Shopee';
                $group['platform_badge_type'] = 'goshopee';
            } elseif ($grpHasGo) {
                $group['platform_badge'] = 'Go';
                $group['platform_badge_type'] = 'gofood';
            } elseif ($grpHasGrab) {
                $group['platform_badge'] = 'Grab';
                $group['platform_badge_type'] = 'grabfood';
            } elseif ($grpHasShopee) {
                $group['platform_badge'] = 'Shopee';
                $group['platform_badge_type'] = 'shopeefood';
            } else {
                $group['platform_badge'] = 'Multisaluran';
                $group['platform_badge_type'] = 'multi';
            }

            // Calculate active vs total options
            $activeCount = 0;
            foreach ($filteredOptions as $opt) {
                if (!empty($platformFilter) && $platformFilter !== 'all') {
                    if (($opt['platform_status'] ?? $opt['status']) === 'ON') {
                        $activeCount++;
                    }
                } else {
                    if (($opt['aggregate_status'] ?? $opt['status']) === 'ON') {
                        $activeCount++;
                    }
                }
            }

            $group['options'] = $filteredOptions;
            $group['connected_menus'] = $connectedMenus;
            $group['total_options'] = count($filteredOptions);
            $group['active_options'] = $activeCount;
            $group['group_status'] = ($activeCount === count($filteredOptions) && count($filteredOptions) > 0) ? 'ON' : (($activeCount === 0) ? 'OFF' : 'PARTIAL');
            $group['is_mandatory_broken'] = ((int)$group['is_mandatory'] === 1) && (count($filteredOptions) > 0) && ($activeCount === 0);

            $resultGroups[] = $group;
        }

        $this->success([
            'total_groups' => count($resultGroups),
            'groups' => $resultGroups,
            'critical_warnings' => []
        ]);
    }

    public function toggleOption(int $optionId): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        // Find option and its parent group + outlet
        $stmt = $db->prepare("
            SELECT mo.*, mg.name as group_name, mg.is_mandatory, mg.outlet_id, o.name as outlet_name
            FROM modifier_options mo
            JOIN modifier_groups mg ON mo.modifier_group_id = mg.id
            JOIN outlets o ON mg.outlet_id = o.id
            WHERE mo.id = :id
        ");
        $stmt->execute([':id' => $optionId]);
        $option = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$option) {
            $this->error('Modifier option tidak ditemukan.', 404);
            return;
        }

        $targetPlatform = strtolower(trim($body['platform'] ?? 'all'));
        $newStatus = strtoupper($body['status'] ?? ($option['status'] === 'ON' ? 'OFF' : 'ON'));
        $reason = !empty($body['reason']) ? trim($body['reason']) : null;
        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $actorType = trim($body['actor_type'] ?? 'Owner');

        if (!in_array($newStatus, ['ON', 'OFF'])) {
            $this->error('Status modifier harus ON atau OFF.', 422);
            return;
        }

        $statusBefore = $option['status'];

        $db->beginTransaction();
        try {
            if ($targetPlatform === 'all') {
                // Update option
                $updateStmt = $db->prepare("
                    UPDATE modifier_options 
                    SET status = :status, off_reason = :reason, last_sync_at = datetime('now')
                    WHERE id = :id
                ");
                $updateStmt->execute([
                    ':status' => $newStatus,
                    ':reason' => $newStatus === 'OFF' ? $reason : null,
                    ':id' => $optionId
                ]);

                // Update all listings
                $db->prepare("
                    UPDATE modifier_option_platform_listings
                    SET status = :status, desired_status = :status, last_sync_at = datetime('now')
                    WHERE modifier_option_id = :id
                ")->execute([':status' => $newStatus, ':id' => $optionId]);
            } else {
                // Update specific platform listing
                $db->prepare("
                    UPDATE modifier_option_platform_listings
                    SET status = :status, desired_status = :status, last_sync_at = datetime('now')
                    WHERE modifier_option_id = :id AND platform = :platform
                ")->execute([
                    ':status' => $newStatus,
                    ':id' => $optionId,
                    ':platform' => $targetPlatform
                ]);

                // Recompute option's status
                $chkOpt = $db->prepare("SELECT COUNT(*) as total, SUM(CASE WHEN status = 'ON' THEN 1 ELSE 0 END) as active FROM modifier_option_platform_listings WHERE modifier_option_id = :id");
                $chkOpt->execute([':id' => $optionId]);
                $optStat = $chkOpt->fetch(PDO::FETCH_ASSOC);
                $newOptStatus = ((int)($optStat['active'] ?? 0) > 0) ? 'ON' : 'OFF';

                $db->prepare("
                    UPDATE modifier_options
                    SET status = :status, last_sync_at = datetime('now')
                    WHERE id = :id
                ")->execute([':status' => $newOptStatus, ':id' => $optionId]);
            }

            // Re-evaluate mandatory modifier group condition
            $checkStmt = $db->prepare("
                SELECT COUNT(*) as total, SUM(CASE WHEN status = 'ON' THEN 1 ELSE 0 END) as active
                FROM modifier_options
                WHERE modifier_group_id = :group_id
            ");
            $checkStmt->execute([':group_id' => $option['modifier_group_id']]);
            $groupStat = $checkStmt->fetch(PDO::FETCH_ASSOC);

            $isMandatoryBroken = ((int)$option['is_mandatory'] === 1) && ((int)$groupStat['active'] === 0);

            // Auto-cascading: Jika modifier wajib mati total, menu yang bergantung otomatis ikut MATI (OFF)
            if ((int)$option['is_mandatory'] === 1) {
                if ($isMandatoryBroken) {
                    $autoReason = "Otomatis Nonaktif: Seluruh varian modifier wajib \"{$option['group_name']}\" habis/mati";
                    $db->prepare("
                        UPDATE menu_items 
                        SET aggregate_status = 'OFF', off_reason = :reason 
                        WHERE id IN (SELECT menu_item_id FROM menu_modifier_relations WHERE modifier_group_id = :group_id)
                    ")->execute([
                        ':reason' => $autoReason,
                        ':group_id' => $option['modifier_group_id']
                    ]);

                    $db->prepare("
                        UPDATE menu_platform_listings 
                        SET status = 'OFF', desired_status = 'OFF', last_sync_at = datetime('now'), error_detail = :err
                        WHERE menu_item_id IN (SELECT menu_item_id FROM menu_modifier_relations WHERE modifier_group_id = :group_id)
                    ")->execute([
                        ':err' => "Modifier wajib \"{$option['group_name']}\" habis",
                        ':group_id' => $option['modifier_group_id']
                    ]);
                } else if ((int)$groupStat['active'] > 0) {
                    // Jika salah satu varian diaktifkan kembali, pulihkan menu yang sebelumnya mati otomatis
                    $db->prepare("
                        UPDATE menu_items 
                        SET aggregate_status = 'ON', off_reason = NULL 
                        WHERE id IN (SELECT menu_item_id FROM menu_modifier_relations WHERE modifier_group_id = :group_id)
                          AND (off_reason LIKE 'Otomatis Nonaktif%' OR off_reason IS NULL)
                    ")->execute([
                        ':group_id' => $option['modifier_group_id']
                    ]);

                    $db->prepare("
                        UPDATE menu_platform_listings 
                        SET status = 'ON', desired_status = 'ON', last_sync_at = datetime('now'), error_detail = NULL
                        WHERE menu_item_id IN (SELECT menu_item_id FROM menu_modifier_relations WHERE modifier_group_id = :group_id)
                          AND (error_detail LIKE 'Modifier wajib%' OR error_detail IS NULL)
                    ")->execute([
                        ':group_id' => $option['modifier_group_id']
                    ]);
                }
            }

            // Audit log
            $reminderNote = $isMandatoryBroken ? 'Memicu peringatan kritis: Seluruh opsi modifier wajib OFF!' : null;

            AuditLoggerService::log(
                outletName: $option['outlet_name'],
                platform: 'Semua Platform',
                itemName: $option['name'],
                itemType: 'Modifier',
                statusBefore: $statusBefore,
                statusRequested: $newStatus,
                statusActual: $newStatus,
                actorName: $actorName,
                actorType: $actorType,
                actionType: 'Toggle Single',
                result: 'Berhasil',
                reason: $reason,
                reminderNote: $reminderNote
            );

            // WhatsApp Notification to Owner
            WhatsAppNotificationService::notifyOwner(
                outletName: $option['outlet_name'],
                itemName: "{$option['group_name']} - {$option['name']}",
                platform: 'Semua Platform',
                statusBefore: $statusBefore,
                statusNew: $newStatus,
                actorName: $actorName,
                result: 'Berhasil',
                reason: $reason
            );

            $db->commit();

            $this->success([
                'id' => $optionId,
                'name' => $option['name'],
                'group_id' => (int)$option['modifier_group_id'],
                'group_name' => $option['group_name'],
                'status' => $newStatus,
                'is_mandatory_broken' => $isMandatoryBroken,
                'active_options' => (int)$groupStat['active'],
                'total_options' => (int)$groupStat['total'],
                'reason' => $reason
            ], "Varian modifier \"{$option['name']}\" berhasil diubah menjadi {$newStatus}.");

        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal memperbarui status modifier: ' . $e->getMessage(), 500);
        }
    }
}
