<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use FoodMaster\Services\AuditLoggerService;
use PDO;

class GroupController extends ApiController {

    // Normalize a name for exact matching:
    // - lowercase, trim, collapse spaces, strip punctuation/special chars
    private function normalizeName(string $name): string {
        $name = mb_strtolower(trim($name), 'UTF-8');
        $name = preg_replace('/\s+/', ' ', $name);
        $name = preg_replace('/[^\p{L}\p{N}\s]/u', '', $name);
        return trim($name);
    }

    // Recompute group_type from its current memberships
    private function recomputeGroupType(PDO $db, int $groupId): void {
        $stmt = $db->prepare("SELECT membership_type FROM group_memberships WHERE group_id = ?");
        $stmt->execute([$groupId]);
        $types = array_column($stmt->fetchAll(PDO::FETCH_ASSOC), 'membership_type');

        if (empty($types)) {
            $db->prepare("DELETE FROM item_groups WHERE id = ?")->execute([$groupId]);
            return;
        }

        $hasAuto   = in_array('auto', $types);
        $hasManual = in_array('manual', $types);

        $groupType = $hasAuto && $hasManual ? 'hybrid' : ($hasAuto ? 'auto' : 'manual');

        $db->prepare("UPDATE item_groups SET group_type = ?, updated_at = datetime('now') WHERE id = ?")
           ->execute([$groupType, $groupId]);
    }

    // Build full group payload (members with item details) for a list of group rows
    private function buildGroupsPayload(PDO $db, array $groupRows): array {
        if (empty($groupRows)) return [];

        $groupIds  = array_column($groupRows, 'id');
        $domain    = $groupRows[0]['domain'] ?? 'menu';
        $placeholders = implode(',', array_fill(0, count($groupIds), '?'));

        if ($domain === 'menu') {
            $memberStmt = $db->prepare("
                SELECT gm.group_id, gm.item_id, gm.membership_type,
                       mi.name, mi.category, mi.aggregate_status,
                       mi.price_online, mi.price_offline, mi.outlet_id,
                       o.name as outlet_name
                FROM group_memberships gm
                JOIN menu_items mi ON mi.id = gm.item_id
                JOIN outlets o ON o.id = mi.outlet_id
                WHERE gm.group_id IN ($placeholders) AND gm.domain = 'menu'
                ORDER BY gm.id ASC
            ");
        } else {
            $memberStmt = $db->prepare("
                SELECT gm.group_id, gm.item_id, gm.membership_type,
                       mo.name, mo.price, mo.status as aggregate_status,
                       mg.outlet_id,
                       o.name as outlet_name
                FROM group_memberships gm
                JOIN modifier_options mo ON mo.id = gm.item_id
                JOIN modifier_groups mg ON mg.id = mo.modifier_group_id
                JOIN outlets o ON o.id = mg.outlet_id
                WHERE gm.group_id IN ($placeholders) AND gm.domain = 'variation'
                ORDER BY gm.id ASC
            ");
        }
        $memberStmt->execute($groupIds);
        $allMembers = $memberStmt->fetchAll(PDO::FETCH_ASSOC);

        // Fetch platform listings for menu members
        $listingsMap = [];
        if ($domain === 'menu') {
            $itemIds = array_unique(array_column($allMembers, 'item_id'));
            if (!empty($itemIds)) {
                $lph = implode(',', array_fill(0, count($itemIds), '?'));
                $lStmt = $db->prepare("
                    SELECT mpl.menu_item_id, mpl.platform, mpl.status, mpl.price, mpl.fake_price,
                           mpl.custom_name, COALESCE(p.name, mpl.platform) as platform_name,
                           COALESCE(p.color, '#64748B') as platform_color
                    FROM menu_platform_listings mpl
                    LEFT JOIN platforms p ON mpl.platform = p.code
                    WHERE mpl.menu_item_id IN ($lph)
                    ORDER BY mpl.platform ASC
                ");
                $lStmt->execute($itemIds);
                foreach ($lStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
                    $listingsMap[$row['menu_item_id']][] = $row;
                }
            }
        }

        // Index members by group_id
        $membersByGroup = [];
        foreach ($allMembers as $m) {
            $m['listings'] = $listingsMap[$m['item_id']] ?? [];
            $membersByGroup[$m['group_id']][] = $m;
        }

        // Build result
        $result = [];
        foreach ($groupRows as $g) {
            $members = $membersByGroup[$g['id']] ?? [];
            $statuses = array_column($members, 'aggregate_status');
            $uniqueStatuses = array_unique($statuses);

            $groupStatus = 'mixed';
            if (count($uniqueStatuses) === 1) {
                $groupStatus = strtoupper($uniqueStatuses[0]) === 'ON' ? 'all_on' : 'all_off';
            } elseif (empty($statuses)) {
                $groupStatus = 'all_on';
            }

            $memberTypes = array_column($members, 'membership_type');
            $hasAuto   = in_array('auto', $memberTypes);
            $hasManual = in_array('manual', $memberTypes);
            $computedType = $hasAuto && $hasManual ? 'hybrid' : ($hasAuto ? 'auto' : 'manual');

            $result[] = array_merge($g, [
                'group_type'   => $computedType,
                'group_status' => $groupStatus,
                'member_count' => count($members),
                'members'      => $members,
            ]);
        }

        return $result;
    }

    // GET /api/groups?outlet_id=&domain=menu|variation
    public function listGroups(): void {
        $db = Database::getConnection();
        $outletId = isset($_GET['outlet_id']) ? (int)$_GET['outlet_id'] : 0;
        $domain   = in_array($_GET['domain'] ?? '', ['menu', 'variation']) ? $_GET['domain'] : 'menu';

        $sql = "SELECT * FROM item_groups WHERE domain = :domain";
        $params = [':domain' => $domain];
        if ($outletId > 0) {
            $sql .= " AND outlet_id = :outlet_id";
            $params[':outlet_id'] = $outletId;
        }
        $sql .= " ORDER BY name ASC";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $groupRows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $groups = $this->buildGroupsPayload($db, $groupRows);
        $this->success(['groups' => $groups]);
    }

    // POST /api/groups/auto-sync  body: { outlet_id, domain }
    public function syncAutoGroups(): void {
        $db = Database::getConnection();
        $body     = $this->getJsonBody();
        $outletId = (int)($body['outlet_id'] ?? 0);
        $domain   = in_array($body['domain'] ?? '', ['menu', 'variation']) ? $body['domain'] : 'menu';

        if ($outletId <= 0) {
            $this->error('outlet_id wajib disertakan.', 422);
            return;
        }

        // Collect items and their normalized names
        if ($domain === 'menu') {
            $stmt = $db->prepare("SELECT id, name FROM menu_items WHERE outlet_id = ?");
        } else {
            $stmt = $db->prepare("
                SELECT mo.id, mo.name
                FROM modifier_options mo
                JOIN modifier_groups mg ON mg.id = mo.modifier_group_id
                WHERE mg.outlet_id = ?
            ");
        }
        $stmt->execute([$outletId]);
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Group by normalized name
        $nameMap = [];
        foreach ($items as $item) {
            $norm = $this->normalizeName($item['name']);
            if ($norm === '') continue;
            $nameMap[$norm][] = $item['id'];
        }

        $db->beginTransaction();
        try {
            $createdCount = 0;
            $updatedCount = 0;

            foreach ($nameMap as $norm => $itemIds) {
                if (count($itemIds) < 2) continue; // No auto-group for single items

                // Find existing auto group for this normalized name in outlet
                $existing = $db->prepare("
                    SELECT ig.id FROM item_groups ig
                    WHERE ig.outlet_id = ? AND ig.domain = ? AND LOWER(TRIM(ig.name)) = ?
                    LIMIT 1
                ");
                $existing->execute([$outletId, $domain, $norm]);
                $existingGroup = $existing->fetch(PDO::FETCH_ASSOC);

                if ($existingGroup) {
                    $groupId = (int)$existingGroup['id'];
                    $updatedCount++;
                } else {
                    // Use original (non-normalized) name from the first item
                    $firstItem = $items[array_search($itemIds[0], array_column($items, 'id'))];
                    $groupName = $firstItem ? $firstItem['name'] : $norm;

                    $db->prepare("
                        INSERT INTO item_groups (outlet_id, domain, name, group_type)
                        VALUES (?, ?, ?, 'auto')
                    ")->execute([$outletId, $domain, $groupName]);
                    $groupId = (int)$db->lastInsertId();
                    $createdCount++;
                }

                // Upsert auto memberships (don't overwrite existing manual memberships)
                foreach ($itemIds as $itemId) {
                    $db->prepare("
                        INSERT OR IGNORE INTO group_memberships (group_id, item_id, domain, membership_type)
                        VALUES (?, ?, ?, 'auto')
                    ")->execute([$groupId, $itemId, $domain]);
                }
            }

            // Remove auto memberships for items that no longer match (name changed)
            $allAutoMembershipsStmt = $db->prepare("
                SELECT gm.id as membership_id, gm.item_id, gm.group_id, ig.name as group_name
                FROM group_memberships gm
                JOIN item_groups ig ON ig.id = gm.group_id
                WHERE ig.outlet_id = ? AND gm.domain = ? AND gm.membership_type = 'auto'
            ");
            $allAutoMembershipsStmt->execute([$outletId, $domain]);
            $autoMemberships = $allAutoMembershipsStmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($autoMemberships as $mem) {
                // Find the item's current normalized name
                if ($domain === 'menu') {
                    $nameStmt = $db->prepare("SELECT name FROM menu_items WHERE id = ?");
                } else {
                    $nameStmt = $db->prepare("SELECT name FROM modifier_options WHERE id = ?");
                }
                $nameStmt->execute([$mem['item_id']]);
                $row = $nameStmt->fetch(PDO::FETCH_ASSOC);
                if (!$row) {
                    // Item deleted - membership will cascade
                    continue;
                }

                $currentNorm = $this->normalizeName($row['name']);
                $groupNorm   = $this->normalizeName($mem['group_name']);

                if ($currentNorm !== $groupNorm) {
                    // Name changed: remove auto membership
                    $db->prepare("DELETE FROM group_memberships WHERE id = ?")
                       ->execute([$mem['membership_id']]);
                }
            }

            // Recompute group types and remove empty groups
            $allGroupsStmt = $db->prepare("SELECT id FROM item_groups WHERE outlet_id = ? AND domain = ?");
            $allGroupsStmt->execute([$outletId, $domain]);
            foreach ($allGroupsStmt->fetchAll(PDO::FETCH_ASSOC) as $g) {
                $this->recomputeGroupType($db, (int)$g['id']);
            }

            $db->commit();
            $this->success(['created' => $createdCount, 'updated' => $updatedCount]);
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Auto-sync gagal: ' . $e->getMessage(), 500);
        }
    }

    // POST /api/groups  body: { outlet_id, domain, name, item_ids[] }
    public function createGroup(): void {
        $db   = Database::getConnection();
        $body = $this->getJsonBody();

        $outletId = (int)($body['outlet_id'] ?? 0);
        $domain   = in_array($body['domain'] ?? '', ['menu', 'variation']) ? $body['domain'] : 'menu';
        $name     = trim($body['name'] ?? '');
        $itemIds  = $body['item_ids'] ?? [];
        $actor    = trim($body['actor_name'] ?? 'Owner');

        if ($outletId <= 0) { $this->error('outlet_id wajib diisi.', 422); return; }
        if ($name === '')   { $this->error('Nama grup tidak boleh kosong.', 422); return; }
        if (empty($itemIds)) { $this->error('Pilih minimal 1 item untuk dimasukkan ke grup.', 422); return; }

        // Verify all items belong to the specified outlet
        if ($domain === 'menu') {
            $ph = implode(',', array_fill(0, count($itemIds), '?'));
            $check = $db->prepare("SELECT COUNT(*) FROM menu_items WHERE id IN ($ph) AND outlet_id = ?");
            $check->execute(array_merge($itemIds, [$outletId]));
        } else {
            $ph = implode(',', array_fill(0, count($itemIds), '?'));
            $check = $db->prepare("
                SELECT COUNT(*) FROM modifier_options mo
                JOIN modifier_groups mg ON mg.id = mo.modifier_group_id
                WHERE mo.id IN ($ph) AND mg.outlet_id = ?
            ");
            $check->execute(array_merge($itemIds, [$outletId]));
        }
        if ((int)$check->fetchColumn() !== count($itemIds)) {
            $this->error('Semua item harus berasal dari outlet yang sama.', 403);
            return;
        }

        $db->beginTransaction();
        try {
            $db->prepare("INSERT INTO item_groups (outlet_id, domain, name, group_type) VALUES (?, ?, ?, 'manual')")
               ->execute([$outletId, $domain, $name]);
            $groupId = (int)$db->lastInsertId();

            $affectedOldGroupIds = [];
            $findOldStmt = $db->prepare("SELECT DISTINCT group_id FROM group_memberships WHERE item_id = ? AND domain = ?");
            $delOldStmt  = $db->prepare("DELETE FROM group_memberships WHERE item_id = ? AND domain = ?");
            $insNewStmt  = $db->prepare("INSERT INTO group_memberships (group_id, item_id, domain, membership_type) VALUES (?, ?, ?, 'manual')");

            foreach ($itemIds as $itemId) {
                $findOldStmt->execute([$itemId, $domain]);
                foreach ($findOldStmt->fetchAll(PDO::FETCH_COLUMN) as $oldGid) {
                    $oldGidInt = (int)$oldGid;
                    if ($oldGidInt > 0 && $oldGidInt !== $groupId) {
                        $affectedOldGroupIds[$oldGidInt] = true;
                    }
                }
                // If item is already in another group, remove from that group
                $delOldStmt->execute([$itemId, $domain]);
                $insNewStmt->execute([$groupId, $itemId, $domain]);
            }

            foreach (array_keys($affectedOldGroupIds) as $oldGid) {
                $this->recomputeGroupType($db, $oldGid);
            }
            $this->recomputeGroupType($db, $groupId);

            AuditLoggerService::log(
                outletName: $this->getOutletName($db, $outletId),
                platform: 'Dashboard',
                itemName: $name,
                itemType: ucfirst($domain),
                statusBefore: '-',
                statusRequested: 'Create Group',
                statusActual: 'Group Created',
                actorName: $actor,
                actorType: 'Owner',
                actionType: 'Create Group',
                result: 'Berhasil',
                reason: null,
                reminderNote: null
            );

            $db->commit();

            $groupStmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
            $groupStmt->execute([$groupId]);
            $groupRow = $groupStmt->fetch(PDO::FETCH_ASSOC);
            $groups = $this->buildGroupsPayload($db, [$groupRow]);

            $this->success(['group' => $groups[0] ?? null], "Grup \"{$name}\" berhasil dibuat.");
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal membuat grup: ' . $e->getMessage(), 500);
        }
    }

    // PUT /api/groups/{id}  body: { name }
    public function updateGroup(int $id): void {
        $db   = Database::getConnection();
        $body = $this->getJsonBody();
        $name = trim($body['name'] ?? '');

        if ($name === '') { $this->error('Nama grup tidak boleh kosong.', 422); return; }

        $stmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
        $stmt->execute([$id]);
        $group = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$group) { $this->error('Grup tidak ditemukan.', 404); return; }

        $db->prepare("UPDATE item_groups SET name = ?, updated_at = datetime('now') WHERE id = ?")
           ->execute([$name, $id]);

        $this->success(['id' => $id, 'name' => $name], "Nama grup berhasil diubah menjadi \"{$name}\".");
    }

    // DELETE /api/groups/{id}  — dissolve group
    public function deleteGroup(int $id): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();
        $actor = trim($body['actor_name'] ?? 'Owner');

        $stmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
        $stmt->execute([$id]);
        $group = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$group) { $this->error('Grup tidak ditemukan.', 404); return; }

        $db->prepare("DELETE FROM item_groups WHERE id = ?")->execute([$id]);

        AuditLoggerService::log(
            outletName: $this->getOutletName($db, (int)$group['outlet_id']),
            platform: 'Dashboard',
            itemName: $group['name'],
            itemType: ucfirst($group['domain']),
            statusBefore: '-',
            statusRequested: 'Dissolve Group',
            statusActual: 'Group Dissolved',
            actorName: $actor,
            actorType: 'Owner',
            actionType: 'Dissolve Group',
            result: 'Berhasil',
            reason: null,
            reminderNote: null
        );

        $this->success([], "Grup \"{$group['name']}\" berhasil dibubarkan.");
    }

    // POST /api/groups/{id}/members  body: { item_id }
    public function addMember(int $groupId): void {
        $db   = Database::getConnection();
        $body = $this->getJsonBody();
        $itemId = (int)($body['item_id'] ?? 0);
        $actor  = trim($body['actor_name'] ?? 'Owner');

        if ($itemId <= 0) { $this->error('item_id tidak valid.', 422); return; }

        $groupStmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
        $groupStmt->execute([$groupId]);
        $group = $groupStmt->fetch(PDO::FETCH_ASSOC);
        if (!$group) { $this->error('Grup tidak ditemukan.', 404); return; }

        // Verify item belongs to same outlet
        if ($group['domain'] === 'menu') {
            $check = $db->prepare("SELECT outlet_id FROM menu_items WHERE id = ?");
        } else {
            $check = $db->prepare("
                SELECT mg.outlet_id FROM modifier_options mo
                JOIN modifier_groups mg ON mg.id = mo.modifier_group_id
                WHERE mo.id = ?
            ");
        }
        $check->execute([$itemId]);
        $itemRow = $check->fetch(PDO::FETCH_ASSOC);
        if (!$itemRow || (int)$itemRow['outlet_id'] !== (int)$group['outlet_id']) {
            $this->error('Item harus berasal dari outlet yang sama dengan grup.', 403);
            return;
        }

        $db->beginTransaction();
        try {
            $findOldStmt = $db->prepare("SELECT DISTINCT group_id FROM group_memberships WHERE item_id = ? AND domain = ?");
            $findOldStmt->execute([$itemId, $group['domain']]);
            $oldGroupIds = array_map('intval', $findOldStmt->fetchAll(PDO::FETCH_COLUMN));

            // Remove from any existing group first
            $db->prepare("DELETE FROM group_memberships WHERE item_id = ? AND domain = ?")
               ->execute([$itemId, $group['domain']]);

            $db->prepare("INSERT INTO group_memberships (group_id, item_id, domain, membership_type) VALUES (?, ?, ?, 'manual')")
               ->execute([$groupId, $itemId, $group['domain']]);

            foreach ($oldGroupIds as $oldGid) {
                if ($oldGid > 0 && $oldGid !== $groupId) {
                    $this->recomputeGroupType($db, $oldGid);
                }
            }
            $this->recomputeGroupType($db, $groupId);

            $db->commit();
            $this->success(['group_id' => $groupId, 'item_id' => $itemId], 'Item berhasil ditambahkan ke grup.');
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal menambahkan anggota: ' . $e->getMessage(), 500);
        }
    }

    // DELETE /api/groups/{id}/members/{item_id}
    public function removeMember(int $groupId, int $itemId): void {
        $db   = Database::getConnection();
        $body = $this->getJsonBody();
        $actor = trim($body['actor_name'] ?? 'Owner');

        $groupStmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
        $groupStmt->execute([$groupId]);
        $group = $groupStmt->fetch(PDO::FETCH_ASSOC);
        if (!$group) { $this->error('Grup tidak ditemukan.', 404); return; }

        // Only manual memberships can be removed
        $memStmt = $db->prepare("SELECT * FROM group_memberships WHERE group_id = ? AND item_id = ?");
        $memStmt->execute([$groupId, $itemId]);
        $membership = $memStmt->fetch(PDO::FETCH_ASSOC);

        if (!$membership) { $this->error('Anggota tidak ditemukan dalam grup ini.', 404); return; }
        if ($membership['membership_type'] === 'auto') {
            $this->error('Anggota Auto tidak dapat dipisahkan selama nama item masih sama.', 403);
            return;
        }

        $db->beginTransaction();
        try {
            $db->prepare("DELETE FROM group_memberships WHERE group_id = ? AND item_id = ?")
               ->execute([$groupId, $itemId]);

            $this->recomputeGroupType($db, $groupId);

            $db->commit();
            $this->success([], 'Anggota berhasil dipisahkan dari grup.');
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal memisahkan anggota: ' . $e->getMessage(), 500);
        }
    }

    // POST /api/groups/{id}/toggle  body: { status, outlet_id, reason?, actor_name? }
    public function toggleGroup(int $groupId): void {
        $db   = Database::getConnection();
        $body = $this->getJsonBody();

        $newStatus = strtoupper($body['status'] ?? 'ON');
        $outletId  = (int)($body['outlet_id'] ?? 0);
        $reason    = trim($body['reason'] ?? ($newStatus === 'OFF' ? 'Dinonaktifkan via Group Toggle' : 'Diaktifkan via Group Toggle'));
        $actor     = trim($body['actor_name'] ?? 'Owner');

        if (!in_array($newStatus, ['ON', 'OFF'])) { $this->error('Status tidak valid.', 422); return; }

        $groupStmt = $db->prepare("SELECT * FROM item_groups WHERE id = ?");
        $groupStmt->execute([$groupId]);
        $group = $groupStmt->fetch(PDO::FETCH_ASSOC);
        if (!$group) { $this->error('Grup tidak ditemukan.', 404); return; }

        // Get all member item_ids
        $memStmt = $db->prepare("SELECT item_id FROM group_memberships WHERE group_id = ?");
        $memStmt->execute([$groupId]);
        $memberIds = array_column($memStmt->fetchAll(PDO::FETCH_ASSOC), 'item_id');

        if (empty($memberIds)) {
            $this->success(['updated' => 0, 'failed' => 0]);
            return;
        }

        $domain = $group['domain'];
        $succeeded = [];
        $failed    = [];

        $db->beginTransaction();
        try {
            foreach ($memberIds as $itemId) {
                try {
                    if ($domain === 'menu') {
                        $db->prepare("
                            UPDATE menu_platform_listings SET status = ?, desired_status = ?, last_sync_at = datetime('now')
                            WHERE menu_item_id = ?
                        ")->execute([$newStatus, $newStatus, $itemId]);

                        $allListings = $db->prepare("SELECT status FROM menu_platform_listings WHERE menu_item_id = ?");
                        $allListings->execute([$itemId]);
                        $statuses = array_column($allListings->fetchAll(PDO::FETCH_ASSOC), 'status');
                        $unique = array_unique($statuses);
                        $newAgg = count($unique) === 1 ? $unique[0] : 'PARTIAL';

                        $db->prepare("UPDATE menu_items SET aggregate_status = ?, off_reason = ?, updated_at = datetime('now') WHERE id = ?")
                           ->execute([$newAgg, $newStatus === 'OFF' ? $reason : null, $itemId]);
                    } else {
                        $db->prepare("UPDATE modifier_options SET status = ?, off_reason = ?, last_sync_at = datetime('now') WHERE id = ?")
                           ->execute([$newStatus, $newStatus === 'OFF' ? $reason : null, $itemId]);
                        $db->prepare("UPDATE modifier_option_platform_listings SET status = ?, desired_status = ?, last_sync_at = datetime('now') WHERE modifier_option_id = ?")
                           ->execute([$newStatus, $newStatus, $itemId]);
                    }
                    $succeeded[] = $itemId;
                } catch (\Exception $e) {
                    $failed[] = ['id' => $itemId, 'error' => $e->getMessage()];
                }
            }

            AuditLoggerService::log(
                outletName: $this->getOutletName($db, (int)$group['outlet_id']),
                platform: 'Dashboard',
                itemName: $group['name'],
                itemType: ucfirst($domain),
                statusBefore: '-',
                statusRequested: $newStatus,
                statusActual: empty($failed) ? 'Berhasil' : 'Sebagian Berhasil',
                actorName: $actor,
                actorType: 'Owner',
                actionType: 'Group Toggle',
                result: empty($failed) ? 'Berhasil' : 'Sebagian Berhasil',
                reason: $reason,
                reminderNote: count($succeeded) . ' berhasil, ' . count($failed) . ' gagal'
            );

            $db->commit();

            $this->success([
                'updated'   => count($succeeded),
                'failed'    => count($failed),
                'failed_ids' => $failed,
                'new_status' => $newStatus,
            ], count($failed) === 0
                ? count($succeeded) . ' item berhasil diubah ke ' . $newStatus . '.'
                : count($succeeded) . ' berhasil, ' . count($failed) . ' gagal.');
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal melakukan group toggle: ' . $e->getMessage(), 500);
        }
    }

    private function getOutletName(PDO $db, int $outletId): string {
        $stmt = $db->prepare("SELECT name FROM outlets WHERE id = ?");
        $stmt->execute([$outletId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? $row['name'] : 'Unknown';
    }
}
