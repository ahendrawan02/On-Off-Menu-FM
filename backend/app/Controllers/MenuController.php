<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use FoodMaster\Services\AuditLoggerService;
use FoodMaster\Services\WhatsAppNotificationService;
use FoodMaster\Services\MandatoryModifierValidator;
use PDO;

class MenuController extends ApiController {
    public function listMenus(): void {
        $db = Database::getConnection();

        $search = trim($_GET['search'] ?? '');
        $outletId = isset($_GET['outlet_id']) && is_numeric($_GET['outlet_id']) ? (int)$_GET['outlet_id'] : 0;
        $statusFilter = trim($_GET['status'] ?? '');
        $platformFilter = trim($_GET['platform'] ?? '');

        $sql = "
            SELECT 
                mi.*,
                o.name as outlet_name,
                o.code as outlet_code,
                o.resto_name,
                o.outlet_name as full_outlet_name,
                o.theme as outlet_theme
            FROM menu_items mi
            JOIN outlets o ON mi.outlet_id = o.id
            WHERE 1=1
        ";
        $params = [];

        if (!empty($search)) {
            $sql .= " AND (LOWER(mi.name) LIKE :search OR LOWER(mi.category) LIKE :search OR EXISTS (SELECT 1 FROM menu_platform_listings mpl_s WHERE mpl_s.menu_item_id = mi.id AND LOWER(mpl_s.custom_name) LIKE :search))";
            $params[':search'] = '%' . strtolower($search) . '%';
        }

        if ($outletId > 0) {
            $sql .= " AND mi.outlet_id = :outlet_id";
            $params[':outlet_id'] = $outletId;
        }

        if (!empty($statusFilter)) {
            $st = strtoupper($statusFilter);
            if ($st === 'OFF') {
                if (!empty($platformFilter) && $platformFilter !== 'all') {
                    $sql .= " AND EXISTS (SELECT 1 FROM menu_platform_listings mpl_f WHERE mpl_f.menu_item_id = mi.id AND mpl_f.platform = :plat_status AND mpl_f.status = 'OFF')";
                    $params[':plat_status'] = strtolower($platformFilter);
                } else {
                    $sql .= " AND (mi.aggregate_status = 'OFF' OR EXISTS (SELECT 1 FROM menu_platform_listings mpl_f WHERE mpl_f.menu_item_id = mi.id AND mpl_f.status = 'OFF'))";
                }
            } elseif ($st === 'ON') {
                if (!empty($platformFilter) && $platformFilter !== 'all') {
                    $sql .= " AND EXISTS (SELECT 1 FROM menu_platform_listings mpl_f WHERE mpl_f.menu_item_id = mi.id AND mpl_f.platform = :plat_status AND mpl_f.status = 'ON')";
                    $params[':plat_status'] = strtolower($platformFilter);
                } else {
                    $sql .= " AND (mi.aggregate_status = 'ON' OR EXISTS (SELECT 1 FROM menu_platform_listings mpl_f WHERE mpl_f.menu_item_id = mi.id AND mpl_f.status = 'ON'))";
                }
            } elseif ($st === 'PARTIAL') {
                $sql .= " AND mi.aggregate_status = 'PARTIAL'";
            }
        }

        $sql .= " ORDER BY mi.id ASC";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $menus = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Fetch platform listings for each menu
        $results = [];

        foreach ($menus as $menu) {
            $listingStmt = $db->prepare("
                SELECT mpl.platform, mpl.status, mpl.desired_status, mpl.price, mpl.fake_price, mpl.last_sync_at, mpl.error_detail, mpl.custom_name,
                       COALESCE(p.name, mpl.platform) as platform_name,
                       COALESCE(p.color, '#64748B') as platform_color
                FROM menu_platform_listings mpl
                LEFT JOIN platforms p ON mpl.platform = p.code
                WHERE mpl.menu_item_id = :menu_id
                ORDER BY mpl.platform ASC
            ");
            $listingStmt->execute([':menu_id' => $menu['id']]);
            $listings = $listingStmt->fetchAll(PDO::FETCH_ASSOC);

            // Re-calculate aggregate status dynamically
            $aggStatus = $this->calculateAggregateStatus($listings);

            // If platform filter is active, check if menu matches
            if (!empty($platformFilter) && $platformFilter !== 'all') {
                $hasPlatform = false;
                foreach ($listings as $l) {
                    if ($l['platform'] === strtolower($platformFilter)) {
                        $hasPlatform = true;
                        break;
                    }
                }
                if (!$hasPlatform) {
                    continue;
                }
            }

            $menu['listings'] = $listings;
            $menu['aggregate_status'] = $aggStatus;
            $menu['has_mandatory_warning'] = false;
            $menu['warning_modifier_group'] = null;

            $results[] = $menu;
        }

        $this->success([
            'total' => count($results),
            'menus' => $results,
            'filter' => [
                'outlet_id' => $outletId,
                'status' => $statusFilter,
                'platform' => $platformFilter,
                'search' => $search
            ]
        ]);
    }

    public function toggleMenu(int $id): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        // Find existing menu
        $stmt = $db->prepare("
            SELECT mi.*, o.name as outlet_name 
            FROM menu_items mi 
            JOIN outlets o ON mi.outlet_id = o.id 
            WHERE mi.id = :id
        ");
        $stmt->execute([':id' => $id]);
        $menu = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$menu) {
            $this->error('Menu item tidak ditemukan.', 404);
            return;
        }

        $targetPlatform = strtolower($body['platform'] ?? 'all');
        $newStatus = strtoupper($body['status'] ?? 'ON');
        $reason = trim($body['reason'] ?? ($newStatus === 'OFF' ? 'Dinonaktifkan oleh pengguna' : 'Diaktifkan kembali'));
        $reminderHours = isset($body['reminder_hours']) ? (int)$body['reminder_hours'] : 1;
        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $actorType = trim($body['actor_type'] ?? 'Owner');

        if (!in_array($newStatus, ['ON', 'OFF'])) {
            $this->error('Status tidak valid. Gunakan ON atau OFF.', 422);
            return;
        }

        $statusBefore = $menu['aggregate_status'];

        // Begin Transaction
        $db->beginTransaction();
        try {
            if ($targetPlatform === 'all') {
                // Update all platform listings
                $updateListing = $db->prepare("
                    UPDATE menu_platform_listings 
                    SET status = :status, desired_status = :status, last_sync_at = datetime('now')
                    WHERE menu_item_id = :id
                ");
                $updateListing->execute([':status' => $newStatus, ':id' => $id]);
            } else {
                // Update single platform
                $updateListing = $db->prepare("
                    UPDATE menu_platform_listings 
                    SET status = :status, desired_status = :status, last_sync_at = datetime('now')
                    WHERE menu_item_id = :id AND platform = :platform
                ");
                $updateListing->execute([
                    ':status' => $newStatus,
                    ':id' => $id,
                    ':platform' => $targetPlatform
                ]);
            }

            // Fetch new listings to compute new aggregate status
            $fetchListings = $db->prepare("
                SELECT mpl.platform, mpl.status, mpl.custom_name,
                       COALESCE(p.name, mpl.platform) as platform_name,
                       COALESCE(p.color, '#64748B') as platform_color
                FROM menu_platform_listings mpl
                LEFT JOIN platforms p ON mpl.platform = p.code
                WHERE mpl.menu_item_id = :id
                ORDER BY mpl.platform ASC
            ");
            $fetchListings->execute([':id' => $id]);
            $newListings = $fetchListings->fetchAll(PDO::FETCH_ASSOC);

            $newAggStatus = $this->calculateAggregateStatus($newListings);

            // Update menu_items record
            $updateMenu = $db->prepare("
                UPDATE menu_items 
                SET aggregate_status = :agg_status,
                    off_reason = :reason,
                    reminder_hours = :reminder_hours,
                    updated_at = datetime('now')
                WHERE id = :id
            ");
            $updateMenu->execute([
                ':agg_status' => $newAggStatus,
                ':reason' => $newStatus === 'OFF' ? $reason : null,
                ':reminder_hours' => $reminderHours,
                ':id' => $id
            ]);

            // Create Audit Log (PRD 14.1)
            $platformLabel = $targetPlatform === 'all' ? 'Semua Platform' : ucfirst($targetPlatform);
            $reminderNote = $newStatus === 'OFF' ? "Reminder diatur setiap {$reminderHours} jam via WhatsApp" : 'Reminder otomatis dibatalkan';

            AuditLoggerService::log(
                outletName: $menu['outlet_name'],
                platform: $platformLabel,
                itemName: $menu['name'],
                itemType: 'Menu',
                statusBefore: $statusBefore,
                statusRequested: $newStatus,
                statusActual: $newAggStatus,
                actorName: $actorName,
                actorType: $actorType,
                actionType: $targetPlatform === 'all' ? 'Bulk Action' : 'Toggle Single',
                result: 'Berhasil',
                reason: $reason,
                reminderNote: $reminderNote
            );

            // WhatsApp Notification to Owner (PRD 12)
            WhatsAppNotificationService::notifyOwner(
                outletName: $menu['outlet_name'],
                itemName: $menu['name'],
                platform: $platformLabel,
                statusBefore: $statusBefore,
                statusNew: $newAggStatus,
                actorName: $actorName,
                result: 'Berhasil',
                reason: $reason
            );

            $db->commit();

            $this->success([
                'id' => $id,
                'name' => $menu['name'],
                'outlet_name' => $menu['outlet_name'],
                'previous_status' => $statusBefore,
                'new_aggregate_status' => $newAggStatus,
                'listings' => $newListings,
                'reminder_hours' => $reminderHours,
                'reason' => $reason
            ], "Status menu \"{$menu['name']}\" berhasil diubah menjadi {$newAggStatus}.");

        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal memperbarui status menu: ' . $e->getMessage(), 500);
        }
    }

    public function bulkToggle(): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        $menuIds = $body['menu_ids'] ?? [];
        $outletId = (int)($body['outlet_id'] ?? 0);
        $newStatus = strtoupper($body['status'] ?? 'ON');
        $reason = trim($body['reason'] ?? 'Bulk action oleh pengguna');
        $reminderHours = (int)($body['reminder_hours'] ?? 1);
        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $actorType = trim($body['actor_type'] ?? 'Owner');

        if (empty($menuIds) || !is_array($menuIds)) {
            $this->error('Daftar menu_ids tidak boleh kosong.', 422);
            return;
        }

        if ($outletId <= 0) {
            $this->error('Outlet ID wajib disertakan untuk bulk action (PRD Section 8).', 422);
            return;
        }

        // Verify that all menu IDs strictly belong to the specified outlet
        $placeholders = implode(',', array_fill(0, count($menuIds), '?'));
        $verifyStmt = $db->prepare("
            SELECT mi.id, mi.name, mi.aggregate_status, o.name as outlet_name 
            FROM menu_items mi
            JOIN outlets o ON mi.outlet_id = o.id
            WHERE mi.id IN ($placeholders) AND mi.outlet_id = ?
        ");
        $verifyParams = array_merge($menuIds, [$outletId]);
        $verifyStmt->execute($verifyParams);
        $verifiedMenus = $verifyStmt->fetchAll(PDO::FETCH_ASSOC);

        if (count($verifiedMenus) !== count($menuIds)) {
            $this->error('Tindakan ditolak: Terdapat menu yang berada di luar cakupan outlet yang dipilih (PRD Section 8).', 403);
            return;
        }

        $db->beginTransaction();
        $updatedItems = [];

        try {
            foreach ($verifiedMenus as $menu) {
                $statusBefore = $menu['aggregate_status'];

                // Update listings
                $db->prepare("
                    UPDATE menu_platform_listings 
                    SET status = :status, desired_status = :status, last_sync_at = datetime('now')
                    WHERE menu_item_id = :id
                ")->execute([':status' => $newStatus, ':id' => $menu['id']]);

                // Update menu item
                $db->prepare("
                    UPDATE menu_items 
                    SET aggregate_status = :status, off_reason = :reason, reminder_hours = :hours, updated_at = datetime('now')
                    WHERE id = :id
                ")->execute([
                    ':status' => $newStatus,
                    ':reason' => $newStatus === 'OFF' ? $reason : null,
                    ':hours' => $reminderHours,
                    ':id' => $menu['id']
                ]);

                // Audit log
                AuditLoggerService::log(
                    outletName: $menu['outlet_name'],
                    platform: 'Semua Platform',
                    itemName: $menu['name'],
                    itemType: 'Menu',
                    statusBefore: $statusBefore,
                    statusRequested: $newStatus,
                    statusActual: $newStatus,
                    actorName: $actorName,
                    actorType: $actorType,
                    actionType: 'Bulk Action',
                    result: 'Berhasil',
                    reason: $reason,
                    reminderNote: $newStatus === 'OFF' ? "Reminder bulk action {$reminderHours} jam" : null
                );

                $updatedItems[] = [
                    'id' => $menu['id'],
                    'name' => $menu['name'],
                    'status' => $newStatus
                ];
            }

            $db->commit();

            $this->success([
                'total_updated' => count($updatedItems),
                'items' => $updatedItems,
                'outlet_id' => $outletId,
                'new_status' => $newStatus
            ], "Berhasil mengubah " . count($updatedItems) . " menu menjadi {$newStatus}.");

        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal menjalankan bulk toggle: ' . $e->getMessage(), 500);
        }
    }

    public function listDiscrepancies(): void {
        $outletId = isset($_GET['outlet_id']) && is_numeric($_GET['outlet_id']) ? (int)$_GET['outlet_id'] : 1;
        $search = trim($_GET['search'] ?? '');
        $filterType = strtoupper(trim($_GET['discrepancy_type'] ?? 'ALL'));
        $platform = strtolower(trim($_GET['platform'] ?? 'all'));

        $allDiscrepancies = [
            1 => [ // Sambikerep (Penyetan Uwenak Sambikerep) - Dari Dokumen Master OFD Cabang Sambikerep
                [
                    'id' => 121,
                    'name' => 'Sambal Matah Air Mata',
                    'menu_code' => 'SBK-21',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Shopee3',
                    'platform_count' => 2,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Sambal Matah Air Mata', 'price' => 8000, 'status' => 'ON', 'reason' => null],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Sambikerep tidak menggunakan GrabFood'],
                        'shopeefood' => ['available' => true, 'name' => 'Sambal Matah Air Mata', 'price' => 8000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'shopeefood',
                            'platform_name' => 'ShopeeFood 3',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terdaftar aktif di GoFood 1, 2 dan ShopeeFood 1, 2, 4, namun terlewat/lupa diinput di ShopeeFood 3."
                        ]
                    ]
                ],
                [
                    'id' => 122,
                    'name' => 'Kerupuk Kaleng Angin',
                    'menu_code' => 'SBK-22',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Go1 & Shopee3',
                    'platform_count' => 2,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Kerupuk Kaleng Angin', 'price' => 3000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di GoFood 1 (Aktif di GoFood 2)'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Sambikerep tidak menggunakan GrabFood'],
                        'shopeefood' => ['available' => true, 'name' => 'Kerupuk Kaleng Angin', 'price' => 3000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'gofood',
                            'platform_name' => 'GoFood 1',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terlewat/lupa diinput pada 2 saluran OFD: GoFood 1 dan ShopeeFood 3."
                        ]
                    ]
                ],
                [
                    'id' => 123,
                    'name' => 'Lalapan Daun Seadanya',
                    'menu_code' => 'SBK-23',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Go1 & Shopee3',
                    'platform_count' => 2,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Lalapan Daun Seadanya', 'price' => 8000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di GoFood 1 (Aktif di GoFood 2)'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Sambikerep tidak menggunakan GrabFood'],
                        'shopeefood' => ['available' => true, 'name' => 'Lalapan Daun Seadanya', 'price' => 8000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'gofood',
                            'platform_name' => 'GoFood 1',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terlewat/lupa diinput pada GoFood 1 dan ShopeeFood 3."
                        ]
                    ]
                ],
                [
                    'id' => 124,
                    'name' => 'Telur Ceplok Setengah Sadar',
                    'menu_code' => 'SBK-24',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Go1 & Shopee3',
                    'platform_count' => 2,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Telur Ceplok Setengah Sadar', 'price' => 10000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di GoFood 1 (Aktif di GoFood 2)'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Sambikerep tidak menggunakan GrabFood'],
                        'shopeefood' => ['available' => true, 'name' => 'Telur Ceplok Setengah Sadar', 'price' => 10000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di ShopeeFood 3 (Aktif di ShopeeFood 1, 2, 4)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'gofood',
                            'platform_name' => 'GoFood 1',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terlewat/lupa diinput pada GoFood 1 dan ShopeeFood 3."
                        ]
                    ]
                ],
                [
                    'id' => 125,
                    'name' => 'Krupuk Udang Tanpa Udang',
                    'menu_code' => 'SBK-25',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Go1, Shopee3, 4',
                    'platform_count' => 2,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Krupuk Udang Tanpa Udang', 'price' => 5000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di GoFood 1 (Aktif di GoFood 2)'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Sambikerep tidak menggunakan GrabFood'],
                        'shopeefood' => ['available' => true, 'name' => 'Krupuk Udang Tanpa Udang', 'price' => 5000, 'status' => 'PARTIAL', 'reason' => 'Terlewat di ShopeeFood 3 & 4 (Aktif di ShopeeFood 1, 2)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'shopeefood',
                            'platform_name' => 'ShopeeFood 3 & 4',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terlewat/lupa diinput pada 3 saluran: GoFood 1, ShopeeFood 3, dan ShopeeFood 4."
                        ]
                    ]
                ],
                [
                    'id' => 126,
                    'name' => 'Paket Lele Panggang + Es Teh',
                    'menu_code' => 'SBK-B01',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle GoFood 2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Paket Lele Panggang + Es Teh', 'price' => 25000, 'status' => 'ON', 'reason' => null],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2'],
                        'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2']
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 127,
                    'name' => 'Paket Bakso Kosong + Jus Emosi',
                    'menu_code' => 'SBK-B02',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle GoFood 2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Paket Bakso Kosong + Jus Emosi', 'price' => 30000, 'status' => 'ON', 'reason' => null],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2'],
                        'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2']
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 128,
                    'name' => 'Paket Ayam Bakar Arang Komplit',
                    'menu_code' => 'SBK-B03',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle GoFood 2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => true, 'name' => 'Paket Ayam Bakar Arang Komplit', 'price' => 35000, 'status' => 'ON', 'reason' => null],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2'],
                        'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GoFood 2']
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 129,
                    'name' => 'Paket Sate Tanpa Daging Berdua',
                    'menu_code' => 'SBK-B04',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Sate Tanpa Daging Berdua', 'price' => 45000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 130,
                    'name' => 'Paket Roti Bakar + Es Campur',
                    'menu_code' => 'SBK-B05',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Roti Bakar + Es Campur', 'price' => 30000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 131,
                    'name' => 'Paket Mie Kuah Kering + Telur',
                    'menu_code' => 'SBK-B06',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Mie Kuah Kering + Telur', 'price' => 22000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 132,
                    'name' => 'Paket Nasi Uduk Tanpa Uduk Hemat',
                    'menu_code' => 'SBK-B07',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Nasi Uduk Tanpa Uduk Hemat', 'price' => 20000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 133,
                    'name' => 'Paket Sultan Sambikerep Kenyang',
                    'menu_code' => 'SBK-B08',
                    'outlet_id' => 1,
                    'outlet_name' => 'Sambikerep',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Sultan Sambikerep Kenyang', 'price' => 48000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ]
            ],
            2 => [ // Gwalk (Penyetan Uwenak Citraland) - Dari Dokumen Master OFD Cabang Gwalk
                [
                    'id' => 219,
                    'name' => 'Kerupuk Kaleng Angin',
                    'menu_code' => 'GWK-19',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Shopee1',
                    'platform_count' => 3,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Gwalk tidak menggunakan GoFood'],
                        'grabfood' => ['available' => true, 'name' => 'Kerupuk Kaleng Angin', 'price' => 2500, 'status' => 'ON', 'reason' => null],
                        'shopeefood' => ['available' => true, 'name' => 'Kerupuk Kaleng Angin', 'price' => 2500, 'status' => 'PARTIAL', 'reason' => 'Lupa Input di ShopeeFood 1 (Aktif di ShopeeFood 2 & 3)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'shopeefood',
                            'platform_name' => 'ShopeeFood 1',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terdaftar di GrabFood, ShopeeFood 2, dan ShopeeFood 3 (Rp 2.500), namun belum diinput pada ShopeeFood 1."
                        ]
                    ]
                ],
                [
                    'id' => 220,
                    'name' => 'Lalapan Daun Seadanya',
                    'menu_code' => 'GWK-20',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Lupa Input Shopee1',
                    'platform_count' => 3,
                    'last_sync' => '3 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Gwalk tidak menggunakan GoFood'],
                        'grabfood' => ['available' => true, 'name' => 'Lalapan Daun Seadanya', 'price' => 7500, 'status' => 'ON', 'reason' => null],
                        'shopeefood' => ['available' => true, 'name' => 'Lalapan Daun Seadanya', 'price' => 7500, 'status' => 'PARTIAL', 'reason' => 'Lupa Input di ShopeeFood 1 (Aktif di ShopeeFood 2 & 3)']
                    ],
                    'candidates' => [
                        [
                            'platform' => 'shopeefood',
                            'platform_name' => 'ShopeeFood 1',
                            'candidate_name' => 'Belum Diinput (NOT_FOUND)',
                            'candidate_price' => 0,
                            'similarity_score' => 0,
                            'note' => "Menu terdaftar di GrabFood, ShopeeFood 2, dan ShopeeFood 3 (Rp 7.500), namun terlewat/lupa diinput pada ShopeeFood 1."
                        ]
                    ]
                ],
                [
                    'id' => 221,
                    'name' => 'Paket Geprek + Es Teh Bimbang',
                    'menu_code' => 'GWK-B01',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle GrabFood',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GrabFood'],
                        'grabfood' => ['available' => true, 'name' => 'Paket Geprek + Es Teh Bimbang', 'price' => 32000, 'status' => 'ON', 'reason' => null],
                        'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GrabFood']
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 222,
                    'name' => 'Paket Bebek + Kol Krispi',
                    'menu_code' => 'GWK-B02',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle GrabFood',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GrabFood'],
                        'grabfood' => ['available' => true, 'name' => 'Paket Bebek + Kol Krispi', 'price' => 40000, 'status' => 'ON', 'reason' => null],
                        'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif GrabFood']
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 223,
                    'name' => 'Paket Terong Galau Komplit',
                    'menu_code' => 'GWK-B03',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Terong Galau Komplit', 'price' => 22000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 224,
                    'name' => 'Paket Lele Terbang Berdua',
                    'menu_code' => 'GWK-B04',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Lele Terbang Berdua', 'price' => 42000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 225,
                    'name' => 'Paket Hemat Akhir Bulan Gwalk',
                    'menu_code' => 'GWK-B05',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee2',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 2'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Hemat Akhir Bulan Gwalk', 'price' => 25000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 226,
                    'name' => 'Paket Ceker Drakor + Jeruk',
                    'menu_code' => 'GWK-B06',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee3',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Ceker Drakor + Jeruk', 'price' => 25000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 227,
                    'name' => 'Paket Nasgor Tanpa Nasi + Kopi',
                    'menu_code' => 'GWK-B07',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee3',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Nasgor Tanpa Nasi + Kopi', 'price' => 38000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 228,
                    'name' => 'Paket Tahu Tempe Ramean',
                    'menu_code' => 'GWK-B08',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee3',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Tahu Tempe Ramean', 'price' => 18000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 229,
                    'name' => 'Paket Usus Melingkar + Teh',
                    'menu_code' => 'GWK-B09',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee3',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Usus Melingkar + Teh', 'price' => 19000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ],
                [
                    'id' => 230,
                    'name' => 'Paket Sultan Gwalk Kenyang',
                    'menu_code' => 'GWK-B10',
                    'outlet_id' => 2,
                    'outlet_name' => 'Gwalk',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Bundle Shopee3',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => [
                        'gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Bundle eksklusif ShopeeFood 3'],
                        'shopeefood' => ['available' => true, 'name' => 'Paket Sultan Gwalk Kenyang', 'price' => 50000, 'status' => 'ON', 'reason' => null]
                    ],
                    'candidates' => null
                ]
            ],
            3 => [ // Northwest
                [
                    'id' => 302,
                    'name' => 'Ayam Geprek Original',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Ayam Geprek Original', 'price' => 25000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog GrabFood'], 'shopeefood' => ['available' => true, 'name' => 'Ayam Geprek', 'price' => 25000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => [['platform' => 'shopeefood', 'platform_name' => 'ShopeeFood', 'candidate_name' => 'Ayam Geprek', 'candidate_price' => 25000, 'similarity_score' => 88, 'note' => 'Platform ShopeeFood mencantumkan nama \'Ayam Geprek\', sedangkan produk acuan terdaftar sebagai \'Ayam Geprek Original\'.']]
                ],
                [
                    'id' => 303,
                    'name' => 'Rice Bowl Beef Teriyaki',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Beef Teriyaki', 'price' => 30000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Rice Bowl Beef Teriyaki', 'price' => 30000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => [['platform' => 'gofood', 'platform_name' => 'GoFood', 'candidate_name' => 'Beef Teriyaki', 'candidate_price' => 30000, 'similarity_score' => 88, 'note' => 'Platform GoFood mencantumkan nama \'Beef Teriyaki\', sedangkan produk acuan terdaftar sebagai \'Rice Bowl Beef Teriyaki\'.']]
                ],
                [
                    'id' => 304,
                    'name' => 'Es Teh Manis',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'NAME_MISMATCH',
                    'discrepancy_label' => 'Nama Berbeda',
                    'platform_count' => 3,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Es Teh', 'price' => 6000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Es Teh Manis', 'price' => 6000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => true, 'name' => 'Es Teh Manis', 'price' => 6000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => [['platform' => 'gofood', 'platform_name' => 'GoFood', 'candidate_name' => 'Es Teh', 'candidate_price' => 6000, 'similarity_score' => 88, 'note' => 'Platform GoFood mencantumkan nama \'Es Teh\', sedangkan produk acuan terdaftar sebagai \'Es Teh Manis\'.']]
                ],
                [
                    'id' => 306,
                    'name' => 'Nasi Putih',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'NAME_MISMATCH',
                    'discrepancy_label' => 'Nama Berbeda',
                    'platform_count' => 3,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Nasi Putih', 'price' => 5000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Nasi Putih', 'price' => 6000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => true, 'name' => 'Nasi Pulen', 'price' => 6000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => [['platform' => 'shopeefood', 'platform_name' => 'ShopeeFood', 'candidate_name' => 'Nasi Pulen', 'candidate_price' => 6000, 'similarity_score' => 88, 'note' => 'Platform ShopeeFood mencantumkan nama \'Nasi Pulen\', sedangkan produk acuan terdaftar sebagai \'Nasi Putih\'.']]
                ],
                [
                    'id' => 307,
                    'name' => 'Kentang Goreng',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'French Fries', 'price' => 18000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Kentang Goreng', 'price' => 18000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => [['platform' => 'gofood', 'platform_name' => 'GoFood', 'candidate_name' => 'French Fries', 'candidate_price' => 18000, 'similarity_score' => 88, 'note' => 'Platform GoFood mencantumkan nama \'French Fries\', sedangkan produk acuan terdaftar sebagai \'Kentang Goreng\'.']]
                ],
                [
                    'id' => 308,
                    'name' => 'Pangsit Goreng',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Pangsit Goreng', 'price' => 16000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog GrabFood'], 'shopeefood' => ['available' => true, 'name' => 'Pangsit Goreng', 'price' => 16000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => null
                ],
                [
                    'id' => 309,
                    'name' => 'Teh Tarik',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Teh Tarik', 'price' => 12000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Teh Tarik', 'price' => 12000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => null
                ],
                [
                    'id' => 310,
                    'name' => 'Nasi Kebuli',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'NAME_MISMATCH',
                    'discrepancy_label' => 'Nama Berbeda',
                    'platform_count' => 3,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Nasi Kebuli', 'price' => 35000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Nasi Kebuli', 'price' => 35000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => true, 'name' => 'Nasi Kebuli Spesial', 'price' => 38000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => [['platform' => 'shopeefood', 'platform_name' => 'ShopeeFood', 'candidate_name' => 'Nasi Kebuli Spesial', 'candidate_price' => 38000, 'similarity_score' => 88, 'note' => 'Platform ShopeeFood mencantumkan nama \'Nasi Kebuli Spesial\', sedangkan produk acuan terdaftar sebagai \'Nasi Kebuli\'.']]
                ],
                [
                    'id' => 311,
                    'name' => 'Ayam Bakar Madu',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Ayam Bakar Madu', 'price' => 30000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => true, 'name' => 'Ayam Bakar Madu', 'price' => 32000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => null
                ],
                [
                    'id' => 312,
                    'name' => 'Sop Iga',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Hanya di 1 Platform',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Sop Iga', 'price' => 40000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog GrabFood'], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => null
                ],
                [
                    'id' => 314,
                    'name' => 'Sambal Matah',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'TWO_PLATFORMS',
                    'discrepancy_label' => 'Hanya di 2 Platform',
                    'platform_count' => 2,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => true, 'name' => 'Sambal Matah', 'price' => 6000, 'status' => 'ON', 'reason' => null], 'grabfood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog GrabFood'], 'shopeefood' => ['available' => true, 'name' => 'Sambal Matah', 'price' => 6000, 'status' => 'ON', 'reason' => null]],
                    'candidates' => null
                ],
                [
                    'id' => 315,
                    'name' => 'Chicken Katsu',
                    'outlet_id' => 3,
                    'outlet_name' => 'Northwest',
                    'discrepancy_type' => 'ONE_PLATFORM',
                    'discrepancy_label' => 'Hanya di 1 Platform',
                    'platform_count' => 1,
                    'last_sync' => '5 menit lalu',
                    'platforms' => ['gofood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog GoFood'], 'grabfood' => ['available' => true, 'name' => 'Chicken Katsu', 'price' => 30000, 'status' => 'ON', 'reason' => null], 'shopeefood' => ['available' => false, 'name' => null, 'price' => null, 'status' => 'NOT_FOUND', 'reason' => 'Menu tidak terdaftar di katalog ShopeeFood']],
                    'candidates' => null
                ],
            ],
        ];

        // If outletId === 0 (all outlets), merge all
        $rawItems = ($outletId > 0 && isset($allDiscrepancies[$outletId])) 
            ? $allDiscrepancies[$outletId] 
            : array_merge($allDiscrepancies[1], $allDiscrepancies[2], $allDiscrepancies[3]);

        // Calculate summary before search/type filters
        $onePlatformCount = 0;
        $twoPlatformsCount = 0;
        $nameMismatchCount = 0;

        foreach ($rawItems as $it) {
            if ($it['discrepancy_type'] === 'ONE_PLATFORM') $onePlatformCount++;
            if ($it['discrepancy_type'] === 'TWO_PLATFORMS') $twoPlatformsCount++;
            if ($it['discrepancy_type'] === 'NAME_MISMATCH' || !empty($it['candidates'])) $nameMismatchCount++;
        }

        $totalCount = count($rawItems);

        // Apply filters
        $filteredItems = array_filter($rawItems, function($it) use ($search, $filterType, $platform) {
            if (!empty($search)) {
                if (stripos($it['name'], $search) === false) {
                    return false;
                }
            }
            if ($filterType !== 'ALL') {
                if ($filterType === 'NAME_MISMATCH') {
                    if ($it['discrepancy_type'] !== 'NAME_MISMATCH' && empty($it['candidates'])) {
                        return false;
                    }
                } else if ($it['discrepancy_type'] !== $filterType) {
                    return false;
                }
            }
            if ($platform !== 'all') {
                $platData = $it['platforms'][$platform] ?? null;
                $hasAvail = !empty($platData['available']);
                $hasCandidate = ($platData['status'] ?? '') === 'CANDIDATE_FOUND';
                if (!$hasAvail && !$hasCandidate) {
                    return false;
                }
            }
            return true;
        });

        $this->success([
            'summary' => [
                'total_discrepancies' => $totalCount,
                'one_platform_count' => $onePlatformCount,
                'two_platforms_count' => $twoPlatformsCount,
                'name_mismatch_count' => $nameMismatchCount,
            ],
            'items' => array_values($filteredItems),
            'filters' => [
                'outlet_id' => $outletId,
                'search' => $search,
                'discrepancy_type' => $filterType,
                'platform' => $platform
            ]
        ]);
    }

    public function addListing(int $menuId): void {
        $db = Database::getConnection();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $platform  = trim($body['platform'] ?? '');
        $price     = isset($body['price']) ? (int)$body['price'] : 0;
        $customName = trim($body['custom_name'] ?? '');
        $status    = strtoupper(trim($body['status'] ?? 'ON'));

        if (empty($platform)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Platform harus dipilih.']);
            return;
        }
        if (!in_array($status, ['ON', 'OFF'])) {
            $status = 'ON';
        }

        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $actorType = trim($body['actor_type'] ?? 'Owner');

        // Verify menu item exists
        $check = $db->prepare("
            SELECT mi.id, mi.name, mi.aggregate_status, o.name as outlet_name
            FROM menu_items mi
            JOIN outlets o ON mi.outlet_id = o.id
            WHERE mi.id = ?
        ");
        $check->execute([$menuId]);
        $menu = $check->fetch(PDO::FETCH_ASSOC);
        if (!$menu) {
            http_response_code(404);
            echo json_encode(['success' => false, 'error' => 'Menu tidak ditemukan.']);
            return;
        }

        // Verify platform exists
        $platCheck = $db->prepare("SELECT code FROM platforms WHERE code = ?");
        $platCheck->execute([$platform]);
        if (!$platCheck->fetch()) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => 'Platform tidak valid.']);
            return;
        }

        // Check duplicate
        $dup = $db->prepare("SELECT id FROM menu_platform_listings WHERE menu_item_id = ? AND platform = ?");
        $dup->execute([$menuId, $platform]);
        if ($dup->fetch()) {
            http_response_code(409);
            echo json_encode(['success' => false, 'error' => 'Listing untuk platform ini sudah ada.']);
            return;
        }

        $stmt = $db->prepare("
            INSERT INTO menu_platform_listings (menu_item_id, platform, status, price, custom_name, last_sync_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ");
        $stmt->execute([$menuId, $platform, $status, $price, $customName ?: null]);

        // Update aggregate status
        $allListings = $db->prepare("SELECT status FROM menu_platform_listings WHERE menu_item_id = ?");
        $allListings->execute([$menuId]);
        $rows = $allListings->fetchAll(PDO::FETCH_ASSOC);
        $aggStatus = $this->calculateAggregateStatus($rows);
        $db->prepare("UPDATE menu_items SET aggregate_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
           ->execute([$aggStatus, $menuId]);

        AuditLoggerService::log(
            outletName: $menu['outlet_name'],
            platform: ucfirst($platform),
            itemName: $menu['name'],
            itemType: 'Menu',
            statusBefore: $menu['aggregate_status'],
            statusRequested: $status,
            statusActual: $aggStatus,
            actorName: $actorName,
            actorType: $actorType,
            actionType: 'Add Listing',
            result: 'Berhasil',
            reason: "Menambahkan listing platform {$platform}" . ($price > 0 ? ' (Rp ' . number_format($price, 0, ',', '.') . ')' : '')
        );

        echo json_encode(['success' => true, 'message' => 'Listing berhasil ditambahkan.']);
    }

    public function deleteListing(int $menuId, string $platform): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();
        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $actorType = trim($body['actor_type'] ?? 'Owner');

        $menuStmt = $db->prepare("
            SELECT mi.id, mi.name, mi.aggregate_status, o.name as outlet_name
            FROM menu_items mi
            JOIN outlets o ON mi.outlet_id = o.id
            WHERE mi.id = ?
        ");
        $menuStmt->execute([$menuId]);
        $menu = $menuStmt->fetch(PDO::FETCH_ASSOC);

        $stmt = $db->prepare("DELETE FROM menu_platform_listings WHERE menu_item_id = ? AND platform = ?");
        $stmt->execute([$menuId, $platform]);

        if ($stmt->rowCount() === 0) {
            http_response_code(404);
            echo json_encode(['success' => false, 'error' => 'Listing tidak ditemukan.']);
            return;
        }

        $allListings = $db->prepare("SELECT status FROM menu_platform_listings WHERE menu_item_id = ?");
        $allListings->execute([$menuId]);
        $rows = $allListings->fetchAll(PDO::FETCH_ASSOC);
        $aggStatus = $this->calculateAggregateStatus($rows);
        $db->prepare("UPDATE menu_items SET aggregate_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
           ->execute([$aggStatus, $menuId]);

        if ($menu) {
            AuditLoggerService::log(
                outletName: $menu['outlet_name'],
                platform: ucfirst($platform),
                itemName: $menu['name'],
                itemType: 'Menu',
                statusBefore: $menu['aggregate_status'],
                statusRequested: 'DELETED',
                statusActual: $aggStatus,
                actorName: $actorName,
                actorType: $actorType,
                actionType: 'Delete Listing',
                result: 'Berhasil',
                reason: "Menghapus listing platform {$platform}"
            );
        }

        echo json_encode(['success' => true, 'message' => 'Listing berhasil dihapus.']);
    }

    private function calculateAggregateStatus(array $listings): string {
        if (empty($listings)) {
            return 'OFF';
        }

        $statuses = array_map(fn($l) => strtoupper($l['status']), $listings);
        $unique = array_unique($statuses);

        if (count($unique) === 1) {
            return $unique[0]; // All ON or All OFF
        }

        return 'PARTIAL';
    }
}
