<?php
require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = $_GET['id'] ?? null;

match ($method) {
    'GET'    => $id ? load_clip($id)   : list_clips(),
    'POST'   => create_clip(),
    'PUT'    => update_clip($id),
    'DELETE' => delete_clip($id),
    default  => json_error('Method not allowed', 405),
};

// ── List ──────────────────────────────────────────────────────────────────────

function list_clips(): void {
    $clips = [];
    foreach (glob(DATA_DIR . '/*/clip.json') as $file) {
        $data = json_decode(file_get_contents($file), true);
        if ($data) {
            $clips[] = [
                'id'   => $data['id']   ?? basename(dirname($file)),
                'name' => $data['name'] ?? 'untitled',
            ];
        }
    }
    echo json_encode($clips);
}

// ── Load ──────────────────────────────────────────────────────────────────────

function load_clip(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid clip ID');
    }
    $file = DATA_DIR . "/$id/clip.json";
    if (!file_exists($file)) {
        json_error('Clip not found', 404);
    }
    echo file_get_contents($file);
}

// ── Create ────────────────────────────────────────────────────────────────────

function create_clip(): void {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) {
        json_error('Invalid JSON body');
    }

    $id  = generate_uuid();
    $dir = DATA_DIR . "/$id";
    mkdir($dir, 0755);

    $clip = sanitize_clip($body, $id);
    file_put_contents("$dir/clip.json", json_encode($clip, JSON_PRETTY_PRINT));

    http_response_code(201);
    echo json_encode(['id' => $id, 'name' => $clip['name']]);
}

// ── Update ────────────────────────────────────────────────────────────────────

function update_clip(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid clip ID');
    }
    $dir = DATA_DIR . "/$id";
    if (!is_dir($dir)) {
        json_error('Clip not found', 404);
    }

    $body = json_decode(file_get_contents('php://input'), true);
    if (!$body) {
        json_error('Invalid JSON body');
    }

    $clip = sanitize_clip($body, $id);
    file_put_contents("$dir/clip.json", json_encode($clip, JSON_PRETTY_PRINT));

    echo json_encode(['id' => $id, 'name' => $clip['name']]);
}

// ── Delete ────────────────────────────────────────────────────────────────────

function delete_clip(?string $id): void {
    if (!$id || !validate_uuid($id)) {
        json_error('Invalid clip ID');
    }
    $dir = DATA_DIR . "/$id";
    if (!is_dir($dir)) {
        json_error('Clip not found', 404);
    }

    array_map('unlink', glob("$dir/*"));
    rmdir($dir);

    echo json_encode(['deleted' => $id]);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function sanitize_clip(array $body, string $id): array {
    return [
        'version'   => 1,
        'id'        => $id,
        'name'      => substr(strip_tags($body['name'] ?? 'untitled'), 0, 100),
        'animation' => [
            'speed'    => (float) ($body['animation']['speed']    ?? 1),
            'duration' => (float) ($body['animation']['duration'] ?? 4),
            'pattern'  => preg_replace('/[^a-z0-9_-]/', '', $body['animation']['pattern'] ?? 'default-loop'),
        ],
        'audio' => [
            'baseNote' => preg_replace('/[^A-Ga-g#b0-9]/', '', $body['audio']['baseNote'] ?? 'F#4'),
            'scale'    => preg_replace('/[^a-z_-]/', '', $body['audio']['scale'] ?? 'major'),
        ],
        'sensors' => array_map(
            fn($s) => [
                'id'     => (int) ($s['id'] ?? 0),
                'x'      => max(0, min(1, (float) ($s['x'] ?? 0))),
                'y'      => max(0, min(1, (float) ($s['y'] ?? 0))),
                'volume' => max(0, min(1, (float) ($s['volume'] ?? 1))),
                'decay'  => max(0.02, min(2, (float) ($s['decay'] ?? 0.15))),
                'delay'  => max(0, min(0.75, (float) ($s['delay'] ?? 0))),
                'octave' => max(-2, min(2, (int) ($s['octave'] ?? 0))),
                'placed' => ($s['placed'] ?? true) !== false,
            ],
            array_slice((array) ($body['sensors'] ?? []), 0, 12)
        ),
    ];
}

function generate_uuid(): string {
    $data    = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}
