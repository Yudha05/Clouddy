<?php
header('Content-Type: application/json');

$file = __DIR__ . '/favorites.json';

// Buat file JSON jika belum ada dengan data awal
if (!file_exists($file)) {
    $defaultCities = [
        ['name' => 'Jakarta', 'country' => 'ID', 'lat' => -6.2088, 'lon' => 106.8456],
        ['name' => 'Tokyo', 'country' => 'JP', 'lat' => 35.6762, 'lon' => 139.6503],
        ['name' => 'London', 'country' => 'UK', 'lat' => 51.5074, 'lon' => -0.1278]
    ];
    file_put_contents($file, json_encode($defaultCities, JSON_PRETTY_PRINT), LOCK_EX);
}

function readFavorites($file) {
    $data = json_decode(file_get_contents($file), true);
    return is_array($data) ? $data : [];
}

function saveFavorites($file, $favorites) {
    file_put_contents($file, json_encode(array_values($favorites), JSON_PRETTY_PRINT), LOCK_EX);
}

$method = $_SERVER['REQUEST_METHOD'];

// 1. Ambil daftar kota favorit (GET)
if ($method === 'GET') {
    echo json_encode(readFavorites($file));
    exit;
}

// 2. Simpan kota favorit baru (POST)
if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);

    if (!isset($input['name']) || empty(trim($input['name']))) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Nama kota wajib diisi']);
        exit;
    }

    $lat = floatval($input['lat'] ?? -6.2088);
    $lon = floatval($input['lon'] ?? 106.8456);
    if ($lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Koordinat tidak valid']);
        exit;
    }

    $favorites = readFavorites($file);

    // Cek duplikasi kota
    foreach ($favorites as $city) {
        if (strtolower($city['name']) === strtolower(trim($input['name']))) {
            http_response_code(409);
            echo json_encode(['status' => 'error', 'message' => 'Kota sudah ada di daftar favorit']);
            exit;
        }
    }

    // Disimpan apa adanya (teks mentah); escape dilakukan di sisi tampilan (JS)
    $newCity = [
        'name' => mb_substr(trim($input['name']), 0, 100),
        'country' => mb_substr(trim($input['country'] ?? 'ID'), 0, 10),
        'lat' => $lat,
        'lon' => $lon
    ];

    $favorites[] = $newCity;
    saveFavorites($file, $favorites);

    echo json_encode(['status' => 'success', 'data' => $newCity]);
    exit;
}

// 3. Hapus kota favorit (DELETE)
if ($method === 'DELETE') {
    $input = json_decode(file_get_contents('php://input'), true);
    $cityToDelete = strtolower(trim($input['name'] ?? ''));

    $favorites = array_filter(readFavorites($file), function($city) use ($cityToDelete) {
        return strtolower($city['name']) !== $cityToDelete;
    });

    saveFavorites($file, $favorites);
    echo json_encode(['status' => 'success', 'message' => 'Kota dihapus']);
    exit;
}

http_response_code(405);
echo json_encode(['status' => 'error', 'message' => 'Method tidak didukung']);
?>