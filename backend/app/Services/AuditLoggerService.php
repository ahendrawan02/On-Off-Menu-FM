<?php
namespace FoodMaster\Services;

use FoodMaster\Config\Database;
use PDO;

class AuditLoggerService {
    public static function log(
        string $outletName,
        string $platform,
        string $itemName,
        string $itemType,
        ?string $statusBefore,
        ?string $statusRequested,
        string $statusActual,
        string $actorName,
        string $actorType,
        string $actionType,
        string $result,
        ?string $reason = null,
        ?string $reminderNote = null
    ): int {
        $db = Database::getConnection();
        $stmt = $db->prepare("
            INSERT INTO audit_logs (
                timestamp, outlet_name, platform, item_name, item_type,
                status_before, status_requested, status_actual,
                actor_name, actor_type, action_type, result, reason, reminder_note
            ) VALUES (
                datetime('now'), :outlet_name, :platform, :item_name, :item_type,
                :status_before, :status_requested, :status_actual,
                :actor_name, :actor_type, :action_type, :result, :reason, :reminder_note
            )
        ");

        $stmt->execute([
            ':outlet_name' => $outletName,
            ':platform' => $platform,
            ':item_name' => $itemName,
            ':item_type' => $itemType,
            ':status_before' => $statusBefore,
            ':status_requested' => $statusRequested,
            ':status_actual' => $statusActual,
            ':actor_name' => $actorName,
            ':actor_type' => $actorType,
            ':action_type' => $actionType,
            ':result' => $result,
            ':reason' => $reason,
            ':reminder_note' => $reminderNote,
        ]);

        return (int)$db->lastInsertId();
    }
}
