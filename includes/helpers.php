<?php
declare(strict_types=1);

function strOrNull($value): ?string {
    $value = trim((string)($value ?? ''));
    return $value === '' ? null : $value;
}

function enumOrDefault($value, array $allowed, string $default): string {
    return in_array($value, $allowed, true) ? $value : $default;
}

// ── Süreç Geçmişi (durum zaman çizelgesi) ──
function logStatusHistory(PDO $pdo, string $entityType, string $entityId, string $durum, ?string $kullaniciId): void {
    $stmt = $pdo->prepare('INSERT INTO status_history (entity_type, entity_id, durum, kullanici_id) VALUES (?, ?, ?, ?)');
    $stmt->execute([$entityType, $entityId, $durum, $kullaniciId]);
}

function fetchStatusHistory(PDO $pdo, string $entityType, string $entityId): array {
    $stmt = $pdo->prepare('SELECT h.durum, h.tarih, h.kullanici_id, u.ad AS kullanici_ad FROM status_history h LEFT JOIN users u ON u.id = h.kullanici_id WHERE h.entity_type = ? AND h.entity_id = ? ORDER BY h.tarih ASC, h.id ASC');
    $stmt->execute([$entityType, $entityId]);
    return array_map(fn(array $r) => ['durum' => $r['durum'], 'tarih' => $r['tarih'], 'kullaniciId' => $r['kullanici_id'], 'kullaniciAd' => $r['kullanici_ad']], $stmt->fetchAll());
}

// Bir portaldaki tüm kayıtların geçmişini tek sorguda çeker (N+1 sorgudan kaçınmak için)
function fetchStatusHistoryMap(PDO $pdo, string $entityType, array $entityIds): array {
    if (!$entityIds) return [];
    $placeholders = implode(',', array_fill(0, count($entityIds), '?'));
    $stmt = $pdo->prepare("SELECT h.entity_id, h.durum, h.tarih, h.kullanici_id, u.ad AS kullanici_ad FROM status_history h LEFT JOIN users u ON u.id = h.kullanici_id WHERE h.entity_type = ? AND h.entity_id IN ($placeholders) ORDER BY h.tarih ASC, h.id ASC");
    $stmt->execute(array_merge([$entityType], $entityIds));
    $map = [];
    foreach ($stmt->fetchAll() as $r) {
        $map[$r['entity_id']][] = ['durum' => $r['durum'], 'tarih' => $r['tarih'], 'kullaniciId' => $r['kullanici_id'], 'kullaniciAd' => $r['kullanici_ad']];
    }
    return $map;
}
