<?php
namespace FoodMaster\Services;

use FoodMaster\Config\Database;
use PDO;

class WhatsAppNotificationService {
    public static function notifyOwner(
        string $outletName,
        string $itemName,
        string $platform,
        string $statusBefore,
        string $statusNew,
        string $actorName,
        string $result,
        ?string $reason = null
    ): void {
        $db = Database::getConnection();

        // Check if owner notification is enabled in settings
        $stmt = $db->prepare("SELECT value FROM settings WHERE key = 'notify_on_status_change'");
        $stmt->execute();
        $setting = $stmt->fetch();
        if ($setting && $setting['value'] !== '1') {
            return;
        }

        // Get owner details
        $phoneStmt = $db->query("SELECT value FROM settings WHERE key = 'owner_phone'");
        $ownerPhone = $phoneStmt->fetchColumn() ?: '+6281234567890';

        $nameStmt = $db->query("SELECT value FROM settings WHERE key = 'owner_name'");
        $ownerName = $nameStmt->fetchColumn() ?: 'Rian Pratama';

        $timeStr = date('d M Y, H:i:s') . ' WIB';

        $message = "🔔 *[FoodMaster Alert]* Perubahan Status Menu/Modifier\n"
                 . "────────────────────────\n"
                 . "🏪 *Outlet:* {$outletName}\n"
                 . "🍽️ *Item:* {$itemName}\n"
                 . "📱 *Platform:* {$platform}\n"
                 . "🔄 *Perubahan:* {$statusBefore} ➔ *{$statusNew}*\n"
                 . "👤 *Aktor:* {$actorName}\n"
                 . "⏱️ *Waktu:* {$timeStr}\n"
                 . "📊 *Hasil:* {$result}\n";

        if ($reason) {
            $message .= "📝 *Alasan:* {$reason}\n";
        }
        $message .= "────────────────────────\n"
                 . "_Pesan otomatis FoodMaster Monitoring System._";

        $insertStmt = $db->prepare("
            INSERT INTO notifications (recipient_phone, recipient_name, message, type, status, sent_at)
            VALUES (:phone, :name, :message, 'whatsapp', 'sent', datetime('now'))
        ");
        $insertStmt->execute([
            ':phone' => $ownerPhone,
            ':name' => $ownerName,
            ':message' => $message
        ]);
    }
}
