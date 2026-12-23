<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use PDO;

class SettingsController extends ApiController {
    public function getSettings(): void {
        $db = Database::getConnection();

        $stmt = $db->query("SELECT * FROM settings");
        $rawSettings = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $settings = [];
        foreach ($rawSettings as $s) {
            $settings[$s['key']] = [
                'value' => $s['value'],
                'description' => $s['description']
            ];
        }

        // Also fetch outlets
        $outletStmt = $db->query("SELECT id, name, code, city, address, phone, manager_name, is_active FROM outlets ORDER BY id ASC");
        $outlets = $outletStmt->fetchAll(PDO::FETCH_ASSOC);

        // Also fetch platforms
        $platformStmt = $db->query("SELECT * FROM platforms");
        $platforms = $platformStmt->fetchAll(PDO::FETCH_ASSOC);

        $this->success([
            'settings' => $settings,
            'outlets' => $outlets,
            'platforms' => $platforms
        ]);
    }

    public function updateSettings(): void {
        $db = Database::getConnection();
        $body = $this->getJsonBody();

        if (empty($body)) {
            $this->error('Data pengaturan tidak boleh kosong.', 422);
            return;
        }

        $db->beginTransaction();
        try {
            $stmt = $db->prepare("
                INSERT INTO settings (key, value) 
                VALUES (:key, :value) 
                ON CONFLICT(key) DO UPDATE SET value = :value
            ");

            foreach ($body as $key => $val) {
                $stmt->execute([
                    ':key' => $key,
                    ':value' => (string)$val
                ]);
            }

            $db->commit();
            $this->success([], 'Pengaturan berhasil disimpan.');
        } catch (\Exception $e) {
            $db->rollBack();
            $this->error('Gagal menyimpan pengaturan: ' . $e->getMessage(), 500);
        }
    }
}
