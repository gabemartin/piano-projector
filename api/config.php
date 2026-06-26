<?php
/**
 * Shared config for API handlers.
 * Sets CORS headers for Vite dev origin and defines the data directory.
 */

define('DATA_DIR',     __DIR__ . '/../data/clips');
define('PATTERNS_DIR', __DIR__ . '/../data/patterns');

// Allow Vite dev server and same-origin production requests
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = ['http://localhost:5173', 'http://127.0.0.1:5173'];
if (in_array($origin, $allowed, true)) {
    header("Access-Control-Allow-Origin: $origin");
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json');

// Preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Ensure data directories exist
if (!is_dir(DATA_DIR)) {
    mkdir(DATA_DIR, 0755, true);
}
if (!is_dir(PATTERNS_DIR)) {
    mkdir(PATTERNS_DIR, 0755, true);
}

/**
 * Validates that $id is a UUID v4 string.
 * Returns false if invalid to prevent path traversal.
 */
function validate_uuid(string $id): bool {
    return (bool) preg_match(
        '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
        $id
    );
}

function json_error(string $msg, int $code = 400): never {
    http_response_code($code);
    echo json_encode(['error' => $msg]);
    exit;
}
