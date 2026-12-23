<?php
namespace FoodMaster\Controllers;

class ApiController {
    protected function json(array $data, int $statusCode = 200): void {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        header('Pragma: no-cache');
        header('Expires: 0');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        exit;
    }

    protected function getJsonBody(): array {
        $raw = file_get_contents('php://input');
        if (empty($raw)) {
            return [];
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }

    protected function error(string $message, int $statusCode = 400, array $extra = []): void {
        $this->json(array_merge([
            'success' => false,
            'error' => $message
        ], $extra), $statusCode);
    }

    protected function success(array $data = [], string $message = 'Success'): void {
        $this->json(array_merge([
            'success' => true,
            'message' => $message
        ], $data), 200);
    }
}
