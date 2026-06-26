<?php
require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = $_GET['id'] ?? null;

match ($method) {
    'GET'    => $id ? load_pattern($id)   : list_patterns(),
    'POST'   => create_pattern(),
    'PUT'    => update_pattern($id),
    'DELETE' => delete_pattern($id),
    default  => json_error('Method not allowed', 405),
};

function list_patterns(): void {
    $patterns = [];
    foreach (glob(PATTERNS_DIR . '/*/pattern.json') as $file) {
        $data = json_decode(file_get_contents($file), true);
        if ($data) {
            $patterns[] = [
                'id'   => $data['id']   ?? basename(dirname($file)),
                'name' => $data['name'] ?? 'untitled',
            ];
        }
    }
    echo json_encode($patterns);
}

function load_pattern(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid pattern ID');
    }
    $file = PATTERNS_DIR . "/$id/pattern.json";
    if (!file_exists($file)) {
        json_error('Pattern not found', 404);
    }
    echo file_get_contents($file);
}

function create_pattern(): void {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) {
        json_error('Invalid JSON body');
    }

    $id  = generate_uuid();
    $dir = PATTERNS_DIR . "/$id";
    mkdir($dir, 0755);

    $pattern = sanitize_pattern($body, $id);
    file_put_contents("$dir/pattern.json", json_encode($pattern, JSON_PRETTY_PRINT));

    http_response_code(201);
    echo json_encode(['id' => $id, 'name' => $pattern['name']]);
}

function update_pattern(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid pattern ID');
    }
    $dir = PATTERNS_DIR . "/$id";
    if (!is_dir($dir)) {
        json_error('Pattern not found', 404);
    }

    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) {
        json_error('Invalid JSON body');
    }

    $pattern = sanitize_pattern($body, $id);
    file_put_contents("$dir/pattern.json", json_encode($pattern, JSON_PRETTY_PRINT));

    echo json_encode(['id' => $id, 'name' => $pattern['name']]);
}

function delete_pattern(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid pattern ID');
    }
    $dir = PATTERNS_DIR . "/$id";
    if (!is_dir($dir)) {
        json_error('Pattern not found', 404);
    }

    array_map('unlink', glob("$dir/*"));
    rmdir($dir);

    echo json_encode(['deleted' => $id]);
}

function sanitize_pattern(array $body, string $id): array {
    return [
        'version'    => 1,
        'id'         => $id,
        'name'       => substr(strip_tags($body['name'] ?? 'untitled'), 0, 100),
        'turntable'  => sanitize_turntable($body['turntable'] ?? []),
        'shapes'     => sanitize_shapes($body['shapes'] ?? []),
        'satellites' => sanitize_satellites($body['satellites'] ?? []),
    ];
}

function sanitize_turntable(array $tt): array {
    return [
        'radius'      => max(0.1, min(0.5, (float) ($tt['radius'] ?? 0.35))),
        'strokeWidth' => max(0.5, min(8, (float) ($tt['strokeWidth'] ?? 2))),
        'stroke'      => sanitize_color($tt['stroke'] ?? '#fff'),
        'fill'        => sanitize_color($tt['fill'] ?? 'none', true),
        'showRing'    => ($tt['showRing'] ?? true) !== false,
    ];
}

function sanitize_shapes(array $shapes): array {
    $out = [];
    foreach (array_slice($shapes, 0, 64) as $s) {
        if (!is_array($s)) continue;
        $type = preg_replace('/[^a-z]/', '', $s['type'] ?? '');
        if (!in_array($type, ['line', 'circle', 'rect', 'arc'], true)) continue;

        $base = [
            'id'           => preg_replace('/[^a-z0-9_-]/', '', $s['id'] ?? uniqid('shape-')),
            'type'         => $type,
            'onTurntable'  => ($s['onTurntable'] ?? true) !== false,
            'stroke'       => sanitize_color($s['stroke'] ?? '#fff'),
            'strokeWidth'  => max(0.5, min(8, (float) ($s['strokeWidth'] ?? 1.5))),
            'opacity'      => max(0, min(1, (float) ($s['opacity'] ?? 1))),
        ];

        $out[] = match ($type) {
            'line' => array_merge($base, [
                'x1' => clamp_norm($s['x1'] ?? 0), 'y1' => clamp_norm($s['y1'] ?? 0),
                'x2' => clamp_norm($s['x2'] ?? 1), 'y2' => clamp_norm($s['y2'] ?? 0),
            ]),
            'circle' => array_merge($base, [
                'cx' => clamp_norm($s['cx'] ?? 0), 'cy' => clamp_norm($s['cy'] ?? 0),
                'r'  => max(0.01, min(2, (float) ($s['r'] ?? 0.15))),
                'fill' => sanitize_color($s['fill'] ?? 'none', true),
            ]),
            'rect' => array_merge($base, [
                'x' => clamp_norm($s['x'] ?? -0.5), 'y' => clamp_norm($s['y'] ?? -0.5),
                'w' => max(0.05, min(2, (float) ($s['w'] ?? 1))),
                'h' => max(0.05, min(2, (float) ($s['h'] ?? 1))),
                'fill' => sanitize_color($s['fill'] ?? 'none', true),
            ]),
            'arc' => array_merge($base, [
                'cx' => clamp_norm($s['cx'] ?? 0), 'cy' => clamp_norm($s['cy'] ?? 0),
                'r'  => max(0.05, min(2, (float) ($s['r'] ?? 0.5))),
                'startAngle' => (float) ($s['startAngle'] ?? 0),
                'endAngle'   => (float) ($s['endAngle']   ?? 180),
            ]),
        };
    }
    return $out;
}

function sanitize_satellites(array $sats): array {
    $out = [];
    foreach (array_slice($sats, 0, 24) as $s) {
        if (!is_array($s)) continue;
        $out[] = [
            'id'              => preg_replace('/[^a-z0-9_-]/', '', $s['id'] ?? uniqid('sat-')),
            'r'               => max(1, min(20, (float) ($s['r'] ?? 4))),
            'fill'            => sanitize_color($s['fill'] ?? '#fff'),
            'orbitRadius'     => max(0.2, min(2, (float) ($s['orbitRadius'] ?? 1))),
            'startAngle'      => (float) ($s['startAngle'] ?? 0),
            'speedMultiplier' => max(0.25, min(4, (float) ($s['speedMultiplier'] ?? 1))),
        ];
    }
    return $out;
}

function clamp_norm(float $v): float {
    return max(-2, min(2, $v));
}

function sanitize_color(string $c, bool $allowNone = false): string {
    if ($allowNone && strtolower($c) === 'none') return 'none';
    return preg_match('/^#[0-9a-f]{3,8}$/i', $c) ? $c : '#fff';
}

function generate_uuid(): string {
    $data    = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}
