<?php
namespace FoodMaster\Controllers;

use FoodMaster\Config\Database;
use PDO;

class AuditLogController extends ApiController {
    public function listLogs(): void {
        $db = Database::getConnection();

        $search = trim($_GET['search'] ?? '');
        $outlet = trim($_GET['outlet'] ?? '');
        $platform = trim($_GET['platform'] ?? '');
        $actor = trim($_GET['actor'] ?? '');
        $result = trim($_GET['result'] ?? '');
        $action = trim($_GET['action_type'] ?? '');
        $limit = isset($_GET['limit']) ? min((int)$_GET['limit'], 100) : 50;
        $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;

        $sql = "SELECT * FROM audit_logs WHERE 1=1";
        $params = [];

        if (!empty($search)) {
            $sql .= " AND (LOWER(item_name) LIKE :search OR LOWER(reason) LIKE :search OR LOWER(actor_name) LIKE :search)";
            $params[':search'] = '%' . strtolower($search) . '%';
        }

        if (!empty($outlet) && $outlet !== 'all') {
            $sql .= " AND LOWER(outlet_name) = :outlet";
            $params[':outlet'] = strtolower($outlet);
        }

        if (!empty($platform) && $platform !== 'all') {
            $sql .= " AND LOWER(platform) LIKE :platform";
            $params[':platform'] = '%' . strtolower($platform) . '%';
        }

        if (!empty($actor) && $actor !== 'all') {
            $sql .= " AND LOWER(actor_type) = :actor";
            $params[':actor'] = strtolower($actor);
        }

        if (!empty($result) && $result !== 'all') {
            $sql .= " AND LOWER(result) = :result";
            $params[':result'] = strtolower($result);
        }

        if (!empty($action) && $action !== 'all') {
            $sql .= " AND LOWER(action_type) = :action";
            $params[':action'] = strtolower($action);
        }

        // Count total matching
        $countSql = preg_replace('/SELECT \* FROM/', 'SELECT COUNT(*) as total FROM', $sql);
        $countStmt = $db->prepare($countSql);
        $countStmt->execute($params);
        $totalCount = (int)$countStmt->fetchColumn();

        // Fetch logs
        $sql .= " ORDER BY id DESC LIMIT :limit OFFSET :offset";
        $stmt = $db->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $logs = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $this->success([
            'total' => $totalCount,
            'limit' => $limit,
            'offset' => $offset,
            'logs' => $logs
        ]);
    }
}
