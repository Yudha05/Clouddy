<?php
header('Content-Type: application/json; charset=utf-8');

$file = __DIR__ . '/favorites.json';

// Buat file JSON jika belum ada dengan data awal
if (!file_exists($file)) {
    $defaultCities = [
        ['name' => 'Jakarta', 'country' => 'ID', 'lat' => -6.2088, 'lon' => 106.8456],
        ['name' => 'Tokyo', 'country' => 'JP', 'lat' => 35.6762, 'lon' => 139.6503],
        ['name' => 'London', 'country' => 'GB', 'lat' => 51.5074, 'lon' => -0.1278]
    ];
    file_put_contents($file, json_encode($defaultCities, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
}

function readFavorites($file) {
    if (!file_exists($file)) {
        return [];
    }
    $raw = file_get_contents($file);
    $raw = ltrim($raw, "\xEF\xBB\xBF");
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function saveFavorites($file, $favorites) {
    $result = file_put_contents(
        $file,
        json_encode(array_values($favorites), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE),
        LOCK_EX
    );
    return $result !== false;
}

function readJsonInput() {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return null;
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : null;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// 1. Ambil daftar kota favorit (GET)
if ($method === 'GET') {
    echo json_encode(readFavorites($file));
    exit;
}

// 2. Simpan kota favorit baru (POST)
if ($method === 'POST') {
    $input = readJsonInput();

    if (!$input || !isset($input['name']) || empty(trim((string)$input['name']))) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Nama kota wajib diisi']);
        exit;
    }

    $rawLat = $input['lat'] ?? -6.2088;
    $rawLon = $input['lon'] ?? 106.8456;
    if (!is_numeric($rawLat) || !is_numeric($rawLon)) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Koordinat harus berupa angka']);
        exit;
    }

    $lat = floatval($rawLat);
    $lon = floatval($rawLon);
    if ($lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Koordinat tidak valid']);
        exit;
    }

    $name = mb_substr(trim((string)$input['name']), 0, 100);
    $country = mb_substr(trim((string)($input['country'] ?? 'ID')), 0, 10);
    $favorites = readFavorites($file);

    // Cek duplikasi kota (nama + negara atau koordinat yang sangat berdekatan)
    foreach ($favorites as $city) {
        $sameName = mb_strtolower($city['name'] ?? '') === mb_strtolower($name);
        $sameCountry = mb_strtolower($city['country'] ?? '') === mb_strtolower($country);
        if ($sameName && ($sameCountry || $country === '')) {
            http_response_code(409);
            echo json_encode(['status' => 'error', 'message' => 'Kota sudah ada di daftar favorit']);
            exit;
        }
    }

    // Disimpan apa adanya (teks mentah); escape dilakukan di sisi tampilan (JS)
    $newCity = [
        'name' => $name,
        'country' => $country,
        'lat' => $lat,
        'lon' => $lon
    ];

    $favorites[] = $newCity;
    if (!saveFavorites($file, $favorites)) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Gagal menyimpan data ke server']);
        exit;
    }

    http_response_code(201);
    echo json_encode(['status' => 'success', 'data' => $newCity]);
    exit;
}

// 3. Hapus kota favorit (DELETE)
if ($method === 'DELETE') {
    $input = readJsonInput();
    $cityToDelete = mb_strtolower(trim((string)($input['name'] ?? ($_GET['name'] ?? ''))));
    $countryToDelete = mb_strtolower(trim((string)($input['country'] ?? ($_GET['country'] ?? ''))));

    if ($cityToDelete === '') {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Nama kota yang akan dihapus wajib diisi']);
        exit;
    }

    $favorites = readFavorites($file);
    $removed = false;
    $updated = [];

    foreach ($favorites as $city) {
        $matchName = mb_strtolower($city['name'] ?? '') === $cityToDelete;
        $matchCountry = $countryToDelete === '' || mb_strtolower($city['country'] ?? '') === $countryToDelete;
        if (!$removed && $matchName && $matchCountry) {
            $removed = true;
            continue;
        }
        $updated[] = $city;
    }

    if (!$removed) {
        http_response_code(404);
        echo json_encode(['status' => 'error', 'message' => 'Kota tidak ditemukan di daftar favorit']);
        exit;
    }

    if (!saveFavorites($file, $updated)) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Gagal memperbarui data di server']);
        exit;
    }

    echo json_encode(['status' => 'success', 'message' => 'Kota dihapus']);
    exit;
}

http_response_code(405);
echo json_encode(['status' => 'error', 'message' => 'Method tidak didukung']);
?>