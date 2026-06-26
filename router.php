<?php
/**
 * PHP built-in server router.
 * Routes /api/* requests to the appropriate PHP handler.
 * All other requests fall through (Vite handles them in dev mode).
 */

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

if (str_starts_with($uri, '/api/')) {
    $script = __DIR__ . $uri;
    // Strip query string and resolve to actual .php file
    if (!str_ends_with($script, '.php')) {
        $script .= '.php';
    }
    if (file_exists($script)) {
        require $script;
        return true;
    }
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'API endpoint not found']);
    return true;
}

// Static file pass-through for the built-in server
return false;
