<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use FoodMaster\Services\AuditLoggerService;
use PDO;

class StaffController extends ApiController {
    public function listStaff(): void {
        $db = Database::getConnection();

        $stmt = $db->query("
            SELECT s.*, 
                   COUNT(soa.id) as assigned_outlets_count,
                   GROUP_CONCAT(o.name, ', ') as outlet_names
            FROM staff_users s
            LEFT JOIN staff_outlet_assignments soa ON soa.staff_id = s.id
            LEFT JOIN outlets o ON soa.outlet_id = o.id
            GROUP BY s.id
            ORDER BY s.id ASC
        ");
        $staffMembers = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Fetch detailed assignments for each staff
        foreach ($staffMembers as &$staff) {
            $assignStmt = $db->prepare("
                SELECT soa.*, o.name as outlet_name, o.code as outlet_code
                FROM staff_outlet_assignments soa
                JOIN outlets o ON soa.outlet_id = o.id
                WHERE soa.staff_id = :staff_id
            ");
            $assignStmt->execute([':staff_id' => $staff['id']]);
            $staff['assignments'] = $assignStmt->fetchAll(PDO::FETCH_ASSOC);
        }

        $this->success([
            'total' => count($staffMembers),
            'staff' => $staffMembers
        ]);
    }

    public function createStaff(): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        $name = trim($body['name'] ?? '');
        $role = trim($body['role'] ?? 'Cashier');
        $phone = trim($body['phone'] ?? '');
        $outletIds = $body['outlet_ids'] ?? [];

        if (empty($name) || empty($phone)) {
            $this->error('Nama dan nomor telepon wajib diisi.', 422);
            return;
        }

        try {
            $db->beginTransaction();

            $insertStaff = $db->prepare("
                INSERT INTO staff_users (name, role, phone, status, created_at)
                VALUES (:name, :role, :phone, 'active', datetime('now'))
            ");
            $insertStaff->execute([
                ':name' => $name,
                ':role' => $role,
                ':phone' => $phone
            ]);
            $staffId = (int)$db->lastInsertId();

            if (!empty($outletIds) && is_array($outletIds)) {
                $assignStmt = $db->prepare("
                    INSERT INTO staff_outlet_assignments (staff_id, outlet_id, platforms, can_toggle_menu, can_toggle_modifier)
                    VALUES (:staff_id, :outlet_id, 'gofood,grabfood,shopeefood', 1, 1)
                ");
                foreach ($outletIds as $oId) {
                    $assignStmt->execute([
                        ':staff_id' => $staffId,
                        ':outlet_id' => (int)$oId
                    ]);
                }
            }

            // Audit Log
            AuditLoggerService::log(
                outletName: 'Multi-Outlet',
                platform: 'Semua Platform',
                itemName: "Staff: {$name}",
                itemType: 'Staff',
                statusBefore: null,
                statusRequested: 'active',
                statusActual: 'active',
                actorName: 'Rian Pratama',
                actorType: 'Owner',
                actionType: 'Staff Created',
                result: 'Berhasil',
                reason: "Pemberian peran {$role} baru kepada {$name}"
            );

            $db->commit();

            $this->success(['id' => $staffId, 'name' => $name], "Staff {$name} berhasil ditambahkan.", 201);
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal menambahkan staff: ' . $e->getMessage(), 500);
        }
    }

    public function revokeAccess(int $id): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        $actorName = trim($body['actor_name'] ?? 'Rian Pratama');
        $reason = trim($body['reason'] ?? 'Pencabutan akses otorisasi oleh Owner');

        $stmt = $db->prepare("SELECT * FROM staff_users WHERE id = :id");
        $stmt->execute([':id' => $id]);
        $staff = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$staff) {
            $this->error('Staff tidak ditemukan.', 404);
            return;
        }

        if ($staff['role'] === 'Owner') {
            $this->error('Akses Owner tidak dapat dicabut.', 403);
            return;
        }

        $db->beginTransaction();
        try {
            // Update staff status to revoked
            $updateStmt = $db->prepare("UPDATE staff_users SET status = 'revoked' WHERE id = :id");
            $updateStmt->execute([':id' => $id]);

            // Disable all permissions
            $db->prepare("
                UPDATE staff_outlet_assignments 
                SET can_toggle_menu = 0, can_toggle_modifier = 0 
                WHERE staff_id = :id
            ")->execute([':id' => $id]);

            // Audit log (PRD 5.4)
            AuditLoggerService::log(
                outletName: 'Semua Outlet',
                platform: 'Semua Platform',
                itemName: "Akses Staff {$staff['name']}",
                itemType: 'Staff',
                statusBefore: $staff['status'],
                statusRequested: 'revoked',
                statusActual: 'revoked',
                actorName: $actorName,
                actorType: 'Owner',
                actionType: 'Access Revoked',
                result: 'Berhasil',
                reason: $reason,
                reminderNote: 'Sesi aktif dan token staff langsung ditolak seketika (PRD 5.4)'
            );

            $db->commit();

            $this->success([
                'id' => $id,
                'name' => $staff['name'],
                'status' => 'revoked'
            ], "Akses staff \"{$staff['name']}\" berhasil dicabut secara permanen.");

        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal mencabut akses staff: ' . $e->getMessage(), 500);
        }
    }

    public function restoreAccess(int $id): void {
        $db = Database::getConnection();

        $stmt = $db->prepare("SELECT * FROM staff_users WHERE id = :id");
        $stmt->execute([':id' => $id]);
        $staff = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$staff) {
            $this->error('Staff tidak ditemukan.', 404);
            return;
        }

        $db->beginTransaction();
        try {
            $db->prepare("UPDATE staff_users SET status = 'active' WHERE id = :id")->execute([':id' => $id]);
            $db->prepare("
                UPDATE staff_outlet_assignments 
                SET can_toggle_menu = 1, can_toggle_modifier = 1 
                WHERE staff_id = :id
            ")->execute([':id' => $id]);

            AuditLoggerService::log(
                outletName: 'Semua Outlet',
                platform: 'Semua Platform',
                itemName: "Akses Staff {$staff['name']}",
                itemType: 'Staff',
                statusBefore: 'revoked',
                statusRequested: 'active',
                statusActual: 'active',
                actorName: 'Rian Pratama',
                actorType: 'Owner',
                actionType: 'Access Restored',
                result: 'Berhasil',
                reason: 'Akses staff diaktifkan kembali'
            );

            $db->commit();

            $this->success([
                'id' => $id,
                'name' => $staff['name'],
                'status' => 'active'
            ], "Akses staff \"{$staff['name']}\" berhasil dipulihkan.");
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal memulihkan akses: ' . $e->getMessage(), 500);
        }
    }
}
