<?php
declare(strict_types=1);
require __DIR__ . '/../_bootstrap.php';

$user = requireAuth($pdo);

require __DIR__ . '/../../includes/teklif.php';

function normalizePortal($value): ?string {
    $value = (string)($value ?? '');
    return in_array($value, ['servis', 'satis', 'ihracat'], true) ? $value : null;
}

// Arşiv ayrı sütunda değil süreç geçmişinde tutulur: son arşiv olayı belirler, olay yoksa teklif aktiftir
function teklifArsivde(array $gecmis): bool {
    $arsivde = false;
    foreach ($gecmis as $h) {
        if ($h['durum'] === 'Arşive Alındı') $arsivde = true;
        elseif ($h['durum'] === 'Aktife Alındı') $arsivde = false;
    }
    return $arsivde;
}

function teklifResponse(PDO $pdo, array $row, ?array $satirlar = null, ?array $durumGecmisi = null): array {
    $durumGecmisi = $durumGecmisi ?? fetchStatusHistory($pdo, 'teklif', $row['id']);
    return [
        'id'                 => $row['id'],
        'portal'             => $row['portal'],
        'teklifNo'           => $row['teklif_no'],
        'musteriId'          => $row['musteri_id'],
        'servisId'           => $row['servis_id'],
        'kayitNo'            => $row['kayit_no'],
        'seriNo'             => $row['seri_no'],
        'kurum'              => $row['kurum'],
        'ilgiliKisi'         => $row['ilgili_kisi'],
        'telefon'            => $row['telefon'],
        'email'              => $row['email'],
        'teklifTarihi'       => $row['teklif_tarihi'],
        'gecerlilikTarihi'   => $row['gecerlilik_tarihi'],
        'notlar'             => $row['notlar'],
        'paraBirimi'         => $row['para_birimi'],
        'odemeKosulu'        => $row['odeme_kosulu'],
        'vade'               => $row['vade'],
        'kdvOran'            => (int)($row['kdv_oran'] ?? 0),
        'teslimat'           => $row['teslimat'],
        'incoterm'           => $row['incoterm'] ?? null,
        'teslimYeri'         => $row['teslim_yeri'] ?? null,
        'bankaHesabi'        => !empty($row['banka_hesabi']) ? json_decode($row['banka_hesabi'], true) : null,
        'sorumlu'            => $row['temsilci_ad'] ?? $row['sorumlu'],
        'temsilciKullanici'  => $row['temsilci_kullanici'] ?? null,
        'temsilciAd'         => $row['temsilci_ad'] ?? null,
        'temsilciEmail'      => $row['temsilci_email'] ?? null,
        'temsilciTelefon'    => $row['temsilci_telefon'] ?? null,
        'durum'              => $row['durum'],
        'redNedeni'          => $row['red_nedeni'],
        'parentId'           => $row['parent_id'],
        'kaynakId'           => $row['kaynak_id'] ?? null,
        'kaynakNo'           => $row['kaynak_no'] ?? null,
        'yerineGecenId'      => $row['yerine_gecen_id'] ?? null,
        'revizyonNo'         => (int)($row['revizyon_no'] ?? 0),
        'satirlar'           => $satirlar ?? fetchSatirlar($pdo, $row['id']),
        'olusturanKullanici' => $row['olusturan_kullanici'],
        'olusturanAd'        => $row['olusturan_ad'] ?? null,
        'olusturanEmail'     => $row['olusturan_email'] ?? null,
        'olusturanTelefon'   => $row['olusturan_telefon'] ?? null,
        'olusturmaTarihi'    => $row['created_at'],
        'durumGecmisi'       => $durumGecmisi,
        'arsivde'            => $row['portal'] !== 'servis' && teklifArsivde($durumGecmisi),
        'yaklasikMaliyet'    => !empty($row['ym_id']) ? ['id' => $row['ym_id'], 'numara' => $row['ym_numara']] : null,
    ];
}

// İstemcinin listesini tazelemesi için değişen tekliflerin güncel hâli
function teklifleriGetir(PDO $pdo, array $ids): array {
    $out = [];
    $stmt = $pdo->prepare(TEKLIF_SELECT . ' WHERE q.id = ?');
    foreach ($ids as $tid) {
        $stmt->execute([$tid]);
        $r = $stmt->fetch();
        if ($r) $out[] = teklifResponse($pdo, $r);
    }
    return $out;
}

function teklifHata(PDO $pdo, int $kod, string $mesaj): void {
    if ($pdo->inTransaction()) $pdo->rollBack();
    http_response_code($kod);
    echo json_encode(['error' => $mesaj]);
    exit;
}

// Revize isteğini doğrular ve aileyi kilitler → [kokId, teklifNo, revizyonNo, kaynakSatiri, yerineGecilecekSatirlar]
function revizeHazirla(PDO $pdo, string $kaynakId, string $portal, array $yerineGecen): array {
    $q = $pdo->prepare('SELECT id, parent_id FROM quotes WHERE id = ? AND portal = ?');
    $q->execute([$kaynakId, $portal]);
    $k = $q->fetch();
    if (!$k || !in_array($portal, ['satis', 'ihracat'], true)) teklifHata($pdo, 404, 'Revize alınacak teklif bulunamadı');
    $kokId = $k['parent_id'] ?? $k['id'];
    $q = $pdo->prepare('SELECT * FROM quotes WHERE id = ? OR parent_id = ? FOR UPDATE');
    $q->execute([$kokId, $kokId]);
    $aile = array_column($q->fetchAll(), null, 'id');
    $kaynak = $aile[$kaynakId] ?? null;
    if (!$kaynak || !in_array($kaynak['durum'], REVIZE_DURUMLARI, true)) teklifHata($pdo, 409, 'Bu durumdaki tekliften revize alınamaz');
    $kokNo = isset($aile[$kokId]) ? $aile[$kokId]['teklif_no'] : preg_replace('/-R\d+$/', '', $kaynak['teklif_no']);
    [$no, $rev] = sonrakiRevize($pdo, $kokNo);
    $degisecek = [];
    foreach ($aile as $r) {
        $kaynakMi = $r['id'] === $kaynakId && $r['durum'] === 'İletildi';
        $secilenMi = in_array($r['id'], $yerineGecen, true) && in_array($r['durum'], ACIK_DURUMLAR, true);
        if ($kaynakMi || $secilenMi) $degisecek[] = $r;
    }
    return [$kokId, $no, $rev, $kaynak, $degisecek];
}

// Yurtdışı teklif alanları [incoterm, teslim_yeri, banka_hesabi]; diğer portallarda NULL
function ihracatAlanlari(array $input, string $portal): array {
    if ($portal !== 'ihracat') return [null, null, null];
    $incoterm = in_array($input['incoterm'] ?? '', INCOTERMS, true) ? $input['incoterm'] : null;
    $banka = $input['bankaHesabi'] ?? null;
    $bankaJson = null;
    if (is_array($banka) && trim((string)($banka['iban'] ?? '')) !== '') {
        $temiz = [];
        foreach (['bankaAdi', 'sube', 'hesapSahibi', 'iban', 'swift', 'paraBirimi'] as $k) {
            $temiz[$k] = trim((string)($banka[$k] ?? ''));
        }
        $bankaJson = json_encode($temiz, JSON_UNESCAPED_UNICODE);
    }
    return [$incoterm, strOrNull($input['teslimYeri'] ?? null), $bankaJson];
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        $portal = normalizePortal($_GET['portal'] ?? '');
        if (!$portal) {
            http_response_code(400);
            echo json_encode(['error' => 'portal parametresi (servis, satis veya ihracat) zorunlu']);
            exit;
        }
        requirePortalAccess($user, $portal);

        $stmt = $pdo->prepare(TEKLIF_SELECT . ' WHERE q.portal = ? ORDER BY q.created_at DESC');
        $stmt->execute([$portal]);
        $rows = $stmt->fetchAll();

        $satirlarMap = [];
        $durumMap = [];
        if ($rows) {
            $ids = array_column($rows, 'id');
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $satirStmt = $pdo->prepare("SELECT * FROM quote_line_items WHERE quote_id IN ($placeholders) ORDER BY sira ASC, id ASC");
            $satirStmt->execute($ids);
            foreach ($satirStmt->fetchAll() as $s) {
                $satirlarMap[$s['quote_id']][] = mapSatirRow($s);
            }
            $durumMap = fetchStatusHistoryMap($pdo, 'teklif', $ids);
        }

        echo json_encode(['teklifler' => array_map(
            fn(array $r) => teklifResponse($pdo, $r, $satirlarMap[$r['id']] ?? [], $durumMap[$r['id']] ?? []),
            $rows
        )]);
        break;

    case 'POST':
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $portal = normalizePortal($input['portal'] ?? '');
        $kurum = trim((string)($input['kurum'] ?? ''));
        if (!$portal || $kurum === '') {
            http_response_code(400);
            echo json_encode(['error' => 'portal (servis/satis/ihracat) ve kurum adı zorunlu']);
            exit;
        }
        requirePortalAccess($user, $portal);

        $id = 't' . (string)(int)round(microtime(true) * 1000);
        $parentId = strOrNull($input['parentId'] ?? null);
        $revizyonNo = (int)($input['revizyonNo'] ?? 0);
        // Revizyon ise gelen teklifNo kullan, değilse otomatik üret
        $teklifNo = ($parentId !== null && !empty($input['teklifNo']))
            ? trim((string)$input['teklifNo'])
            : nextTeklifNo($pdo, $portal);
        $satirlar = satirlarFromInput($input, $portal);
        $kaynakId = strOrNull($input['kaynakId'] ?? null);
        $kdvOran = ($portal !== 'ihracat' && in_array((int)($input['kdvOran'] ?? 0), [0, 10, 20], true)) ? (int)($input['kdvOran'] ?? 0) : 0;
        [$incoterm, $teslimYeri, $bankaJson] = ihracatAlanlari($input, $portal);
        // Revizede kaynak teklifin temsilcisi (yetkisi sonradan kalkmış olsa bile) aynen aktarılır
        $parentRow = null;
        $temsilciKaynak = $kaynakId ?? $parentId;
        if ($temsilciKaynak !== null) {
            $ps = $pdo->prepare('SELECT temsilci_kullanici, sorumlu FROM quotes WHERE id = ?');
            $ps->execute([$temsilciKaynak]);
            $parentRow = $ps->fetch() ?: null;
        }
        [$temsilciId, $sorumlu] = temsilciCoz($pdo, $input, $portal, $user, $parentRow);

        $pdo->beginTransaction();
        try {
            $kaynak = null;
            $degisecek = [];
            if ($kaynakId !== null) {
                [$parentId, $teklifNo, $revizyonNo, $kaynak, $degisecek] = revizeHazirla($pdo, $kaynakId, $portal, array_map('strval', (array)($input['yerineGecen'] ?? [])));
            }
            $stmt = $pdo->prepare('INSERT INTO quotes (id, portal, teklif_no, parent_id, revizyon_no, musteri_id, servis_id, kayit_no, seri_no, kurum, ilgili_kisi, telefon, email, teklif_tarihi, gecerlilik_tarihi, notlar, para_birimi, odeme_kosulu, vade, kdv_oran, teslimat, incoterm, teslim_yeri, banka_hesabi, sorumlu, temsilci_kullanici, durum, olusturan_kullanici) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([
                $id, $portal, $teklifNo, $parentId, $revizyonNo,
                strOrNull($input['musteriId'] ?? null),
                strOrNull($input['servisId'] ?? null),
                strOrNull($input['kayitNo'] ?? null),
                strOrNull($input['seriNo'] ?? null),
                $kurum,
                strOrNull($input['ilgiliKisi'] ?? null),
                strOrNull($input['telefon'] ?? null),
                strOrNull($input['email'] ?? null),
                strOrNull($input['teklifTarihi'] ?? null),
                strOrNull($input['gecerlilikTarihi'] ?? null),
                strOrNull($input['notlar'] ?? null),
                in_array($input['paraBirimi'] ?? '', PARA_BIRIMLERI, true) ? $input['paraBirimi'] : 'TRY',
                strOrNull($input['odemeKosulu'] ?? null),
                strOrNull($input['vade'] ?? null),
                $kdvOran,
                strOrNull($input['teslimat'] ?? null),
                $incoterm,
                $teslimYeri,
                $bankaJson,
                $sorumlu,
                $temsilciId,
                'Taslak',
                $user['id'],
            ]);
            replaceSatirlar($pdo, $id, $satirlar);
            logStatusHistory($pdo, 'teklif', $id, 'Taslak', $user['id']);
            if ($kaynak) {
                $pdo->prepare('UPDATE quotes SET kaynak_id = ?, kaynak_no = ? WHERE id = ?')->execute([$kaynakId, $kaynak['teklif_no'], $id]);
                foreach ($degisecek as $d) {
                    $pdo->prepare("UPDATE quotes SET durum = 'Revize Edildi', yerine_gecen_id = ?, yerine_onceki_durum = ? WHERE id = ?")->execute([$id, $d['durum'], $d['id']]);
                    logStatusHistory($pdo, 'teklif', $d['id'], 'Revize Edildi', $user['id']);
                }
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $stmt = $pdo->prepare(TEKLIF_SELECT . ' WHERE q.id = ?');
        $stmt->execute([$id]);
        http_response_code(201);
        echo json_encode(['teklif' => teklifResponse($pdo, $stmt->fetch()), 'guncellenen' => teklifleriGetir($pdo, array_column($degisecek, 'id'))]);
        break;

    case 'PUT':
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        // Elle arşive alma / aktife alma (tekli veya toplu)
        if (isset($input['arsivIds'])) {
            $ids = array_values(array_unique(array_map('strval', (array)$input['arsivIds'])));
            $hedef = !empty($input['arsiv']);
            $pdo->beginTransaction();
            try {
                $q = $pdo->prepare('SELECT id, portal FROM quotes WHERE id = ? FOR UPDATE');
                foreach ($ids as $tid) {
                    $q->execute([$tid]);
                    $r = $q->fetch();
                    if (!$r || $r['portal'] === 'servis') teklifHata($pdo, 404, 'Teklif bulunamadı');
                    requirePortalAccess($user, $r['portal']);
                    if (teklifArsivde(fetchStatusHistory($pdo, 'teklif', $tid)) !== $hedef) {
                        logStatusHistory($pdo, 'teklif', $tid, $hedef ? 'Arşive Alındı' : 'Aktife Alındı', $user['id']);
                    }
                }
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }
            echo json_encode(['guncellenen' => teklifleriGetir($pdo, $ids)]);
            break;
        }

        $id = (string)($input['id'] ?? '');
        $kurum = trim((string)($input['kurum'] ?? ''));
        if ($id === '' || $kurum === '') {
            http_response_code(400);
            echo json_encode(['error' => 'id ve kurum adı zorunlu']);
            exit;
        }

        $check = $pdo->prepare('SELECT * FROM quotes WHERE id = ?');
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            http_response_code(404);
            echo json_encode(['error' => 'Teklif bulunamadı']);
            exit;
        }
        requirePortalAccess($user, $existing['portal']);
        // Satış ve ihracatta sonuçlanmış veya arşive alınmış teklif salt okunurdur
        if ($existing['portal'] !== 'servis') {
            if (!in_array($existing['durum'], ACIK_DURUMLAR, true)) {
                teklifHata($pdo, 409, 'Sonuçlanmış teklif değiştirilemez. Değişiklik için revize alın.');
            }
            if (teklifArsivde(fetchStatusHistory($pdo, 'teklif', $id))) {
                teklifHata($pdo, 409, 'Arşivdeki teklif değiştirilemez. Önce aktife alın.');
            }
        }

        $satirlar = satirlarFromInput($input, $existing['portal']);
        $kdvOran = ($existing['portal'] !== 'ihracat' && in_array((int)($input['kdvOran'] ?? 0), [0, 10, 20], true)) ? (int)($input['kdvOran'] ?? 0) : 0;
        [$incoterm, $teslimYeri, $bankaJson] = ihracatAlanlari($input, $existing['portal']);
        $yeniDurum = enumOrDefault($input['durum'] ?? $existing['durum'], DURUM_DEGERLERI, $existing['durum']);
        [$temsilciId, $sorumlu] = temsilciCoz($pdo, $input, $existing['portal'], $user, $existing);

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('UPDATE quotes SET musteri_id=?, servis_id=?, kayit_no=?, seri_no=?, kurum=?, ilgili_kisi=?, telefon=?, email=?, teklif_tarihi=?, gecerlilik_tarihi=?, notlar=?, para_birimi=?, odeme_kosulu=?, vade=?, kdv_oran=?, teslimat=?, incoterm=?, teslim_yeri=?, banka_hesabi=?, sorumlu=?, temsilci_kullanici=?, durum=?, red_nedeni=? WHERE id=?');
            $stmt->execute([
                strOrNull($input['musteriId'] ?? null),
                strOrNull($input['servisId'] ?? null),
                strOrNull($input['kayitNo'] ?? null),
                strOrNull($input['seriNo'] ?? null),
                $kurum,
                strOrNull($input['ilgiliKisi'] ?? null),
                strOrNull($input['telefon'] ?? null),
                strOrNull($input['email'] ?? null),
                strOrNull($input['teklifTarihi'] ?? null),
                strOrNull($input['gecerlilikTarihi'] ?? null),
                strOrNull($input['notlar'] ?? null),
                in_array($input['paraBirimi'] ?? '', PARA_BIRIMLERI, true) ? $input['paraBirimi'] : 'TRY',
                strOrNull($input['odemeKosulu'] ?? null),
                strOrNull($input['vade'] ?? null),
                $kdvOran,
                strOrNull($input['teslimat'] ?? null),
                $incoterm,
                $teslimYeri,
                $bankaJson,
                $sorumlu,
                $temsilciId,
                $yeniDurum,
                strOrNull($input['redNedeni'] ?? $existing['red_nedeni']),
                $id,
            ]);
            replaceSatirlar($pdo, $id, $satirlar);
            if ($yeniDurum !== $existing['durum']) {
                logStatusHistory($pdo, 'teklif', $id, $yeniDurum, $user['id']);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $stmt = $pdo->prepare(TEKLIF_SELECT . ' WHERE q.id = ?');
        $stmt->execute([$id]);
        echo json_encode(['teklif' => teklifResponse($pdo, $stmt->fetch())]);
        break;

    case 'DELETE':
        $id = (string)($_GET['id'] ?? '');
        if ($id === '') {
            http_response_code(400);
            echo json_encode(['error' => 'id gerekli']);
            exit;
        }

        $check = $pdo->prepare('SELECT portal, durum, yerine_gecen_id FROM quotes WHERE id = ?');
        $check->execute([$id]);
        $existing = $check->fetch();
        if (!$existing) {
            http_response_code(404);
            echo json_encode(['error' => 'Teklif bulunamadı']);
            exit;
        }
        requirePortalAccess($user, $existing['portal']);

        $acilan = [];
        $pdo->beginTransaction();
        try {
            if ($existing['portal'] !== 'servis') {
                $q = $pdo->prepare("SELECT id, yerine_onceki_durum FROM quotes WHERE yerine_gecen_id = ? AND durum = 'Revize Edildi'");
                $q->execute([$id]);
                foreach ($q->fetchAll() as $r) {
                    if (in_array($existing['durum'], ACIK_DURUMLAR, true)) {
                        // Açık revize silindi: yerini aldığı sürüm önceki durumuna döner
                        $eski = enumOrDefault($r['yerine_onceki_durum'], ACIK_DURUMLAR, 'İletildi');
                        $pdo->prepare('UPDATE quotes SET durum = ?, yerine_gecen_id = NULL, yerine_onceki_durum = NULL WHERE id = ?')->execute([$eski, $r['id']]);
                        logStatusHistory($pdo, 'teklif', $r['id'], $eski, $user['id']);
                        $acilan[] = $r['id'];
                    } else {
                        // Sonuçlanmış sürüm silindi: hiçbir şeyin durumu değişmez, bağ bir sonraki sürüme geçer
                        $pdo->prepare('UPDATE quotes SET yerine_gecen_id = ? WHERE id = ?')->execute([$existing['yerine_gecen_id'], $r['id']]);
                    }
                }
            }
            $pdo->prepare('DELETE FROM quotes WHERE id = ?')->execute([$id]);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        echo json_encode(['ok' => true, 'guncellenen' => teklifleriGetir($pdo, $acilan)]);
        break;

    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method Not Allowed']);
}
