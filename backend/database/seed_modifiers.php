<?php
$db = new PDO("sqlite:" . __DIR__ . "/foodmaster.sqlite");
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// Clear existing modifier tables
$db->exec("DELETE FROM menu_modifier_relations;");
$db->exec("DELETE FROM modifier_options;");
$db->exec("DELETE FROM modifier_groups;");
$db->exec("DELETE FROM sqlite_sequence WHERE name IN ('modifier_groups', 'modifier_options', 'menu_modifier_relations');");

function insertGroup($db, $outletId, $name, $isMandatory, $desc) {
    $stmt = $db->prepare("INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description) VALUES (?, ?, ?, ?)");
    $stmt->execute([$outletId, $name, $isMandatory, $desc]);
    return $db->lastInsertId();
}

function insertOption($db, $groupId, $name, $price, $status = 'ON', $reason = null) {
    $stmt = $db->prepare("INSERT INTO modifier_options (modifier_group_id, name, price, status, off_reason) VALUES (?, ?, ?, ?, ?)");
    $stmt->execute([$groupId, $name, $price, $status, $reason]);
    return $db->lastInsertId();
}

function linkGroupToMenus($db, $groupId, $outletId, $keywords = []) {
    $sql = "SELECT id FROM menu_items WHERE outlet_id = ?";
    $params = [$outletId];
    if (!empty($keywords)) {
        $likes = [];
        foreach ($keywords as $kw) {
            $likes[] = "LOWER(name) LIKE ?";
            $params[] = '%' . strtolower($kw) . '%';
        }
        $sql .= " AND (" . implode(' OR ', $likes) . ")";
    }
    $sql .= " LIMIT 15";
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $menuIds = $stmt->fetchAll(PDO::FETCH_COLUMN);

    $ins = $db->prepare("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)");
    foreach ($menuIds as $mid) {
        $ins->execute([$mid, $groupId]);
    }
    return count($menuIds);
}

echo "Seeding modifiers for Sambikerep (outlet 1)...\n";
// Outlet 1: Sambikerep
// Group 1: Pilihan Sambal Khas [A & B]
$g1 = insertGroup($db, 1, 'Pilihan Sambal Khas', 1, 'Pilihan jenis sambal wajib dipilih pelanggan');
insertOption($db, $g1, 'Sambal Ijo Lado Mudo', 0, 'ON');
insertOption($db, $g1, 'Sambal Merah Balado', 0, 'ON');
insertOption($db, $g1, 'Sambal Bawang Ekstra Pedas', 3000, 'ON');
insertOption($db, $g1, 'Sambal Terasi Matang', 3000, 'ON');
linkGroupToMenus($db, $g1, 1, ['ayam', 'bebek', 'nasi goreng', 'paket', 'soto']);

// Group 2: Tambahan Olahan Telur [A & C]
$g2 = insertGroup($db, 1, 'Tambahan Olahan Telur', 0, 'Pilihan topping telur tambahan untuk menu');
insertOption($db, $g2, 'Telur Dadar Crispy', 5000, 'ON');
insertOption($db, $g2, 'Telur Ceplok Setengah Matang', 5000, 'ON');
insertOption($db, $g2, 'Telur Asin Masir Gurih', 7000, 'OFF', 'Stok telur asin habis dari supplier');
linkGroupToMenus($db, $g2, 1, ['nasi goreng', 'mie goreng', 'soto', 'rawon', 'ayam']);

// Group 3: Level Kepedasan [A, B & C]
$g3 = insertGroup($db, 1, 'Level Kepedasan', 1, 'Tingkat kepedasan masakan wajib ditentukan');
insertOption($db, $g3, 'Level 0: Tidak Pedas', 0, 'ON');
insertOption($db, $g3, 'Level 1: Pedas Sedang', 0, 'ON');
insertOption($db, $g3, 'Level 2: Pedas Nampol', 2000, 'ON');
insertOption($db, $g3, 'Level 3: Pedas Gila', 4000, 'ON');
linkGroupToMenus($db, $g3, 1, ['mie', 'nasi goreng', 'ayam', 'kwetiau', 'teriyaki']);

// Group 4: Pilihan Porsi Nasi [A, B & C]
$g4 = insertGroup($db, 1, 'Pilihan Porsi Nasi', 0, 'Pilihan porsi dan variasi karbohidrat');
insertOption($db, $g4, 'Tambah Nasi Putih 1 Porsi', 6000, 'ON');
insertOption($db, $g4, 'Ganti Nasi Uduk Gurih', 8000, 'ON');
linkGroupToMenus($db, $g4, 1, ['ayam', 'bebek', 'teriyaki', 'soto', 'rawon']);

// Group 5: Tambahan Kerupuk & Rempeyek Khas [A Only]
$g5 = insertGroup($db, 1, 'Tambahan Kerupuk & Rempeyek Khas', 0, 'Camilan pelengkap kriuk tradisional');
insertOption($db, $g5, 'Kerupuk Putih Kaleng', 2000, 'ON');
insertOption($db, $g5, 'Peyek Kacang Renyah Gurih', 4000, 'ON');
insertOption($db, $g5, 'Peyek Teri Asin Gurih', 5000, 'ON');
linkGroupToMenus($db, $g5, 1, ['soto', 'rawon', 'nasi goreng', 'mie']);


echo "Seeding modifiers for Gwalk (outlet 2)...\n";
// Outlet 2: Gwalk
// Group 6: Pilihan Sambal Tradisional [A & B]
$g6 = insertGroup($db, 2, 'Pilihan Sambal Tradisional', 1, 'Pilihan jenis sambal khas selera nusantara');
insertOption($db, $g6, 'Sambal Ijo Padang', 0, 'ON');
insertOption($db, $g6, 'Sambal Merah Balado', 0, 'ON'); // Sama nama & harga dg Sambikerep
insertOption($db, $g6, 'Sambal Bawang Ekstra Pedas', 4000, 'ON'); // Sama nama, beda harga dg Sambikerep (4000 vs 3000)
insertOption($db, $g6, 'Sambal Bajak Pedas Manis', 3500, 'ON');
linkGroupToMenus($db, $g6, 2, ['ayam', 'bebek', 'nasgor', 'rawon', 'soto']);

// Group 7: Pilihan Siraman Kuah Gulai [B & C]
$g7 = insertGroup($db, 2, 'Pilihan Siraman Kuah Gulai', 0, 'Pilihan kuah gulai pelengkap lauk');
insertOption($db, $g7, 'Kuah Gulai Sedang', 0, 'ON');
insertOption($db, $g7, 'Kuah Gulai Banjir Rempah', 2000, 'ON');
insertOption($db, $g7, 'Kuah Opor Gurih', 3000, 'ON');
linkGroupToMenus($db, $g7, 2, ['nasi', 'ayam', 'bebek', 'nasgor']);

// Group 8: Level Kepedasan [A, B & C] (Nama sama dg Sambikerep)
$g8 = insertGroup($db, 2, 'Level Kepedasan', 1, 'Pilih level cabai sesuai selera');
insertOption($db, $g8, 'Level 0: Tidak Pedas', 0, 'ON'); // Sama nama & harga
insertOption($db, $g8, 'Level 1: Pedas Sedang', 0, 'ON'); // Sama nama & harga
insertOption($db, $g8, 'Level 2: Pedas Nampol', 3000, 'ON'); // Sama nama, beda harga dg Sambikerep (3000 vs 2000)
insertOption($db, $g8, 'Level 5: Cabe Rawit Setan', 5000, 'ON');
linkGroupToMenus($db, $g8, 2, ['mie', 'nasgor', 'ayam', 'kwetiau']);

// Group 9: Pilihan Porsi Nasi [A, B & C] (Nama sama dg Sambikerep)
$g9 = insertGroup($db, 2, 'Pilihan Porsi Nasi', 0, 'Opsi porsi nasi tambahan');
insertOption($db, $g9, 'Tambah Nasi Putih 1 Porsi', 7000, 'ON'); // Sama nama, beda harga dg Sambikerep (7000 vs 6000)
insertOption($db, $g9, 'Ekstra Lontong Daun', 5000, 'ON');
linkGroupToMenus($db, $g9, 2, ['ayam', 'bebek', 'soto', 'rawon']);

// Group 10: Pilihan Minuman Segar Gwalk [B Only]
$g10 = insertGroup($db, 2, 'Pilihan Minuman Segar Gwalk', 0, 'Minuman segar pelepas dahaga khas Gwalk');
insertOption($db, $g10, 'Es Teh Manis Jumbo', 5000, 'ON');
insertOption($db, $g10, 'Es Jeruk Peras Murni', 8000, 'OFF', 'Jeruk peras belum restock');
insertOption($db, $g10, 'Es Cincau Gula Aren', 9000, 'ON');
linkGroupToMenus($db, $g10, 2, ['nasgor', 'ayam', 'bebek', 'mie']);


echo "Seeding modifiers for Northwest (outlet 3)...\n";
// Outlet 3: Northwest
// Group 11: Siraman Kuah Kaldu & Gulai [B & C]
$g11 = insertGroup($db, 3, 'Siraman Kuah Kaldu & Gulai', 0, 'Pilihan kuah gurih berempah pelengkap hidangan');
insertOption($db, $g11, 'Kuah Gulai Sedang', 0, 'ON'); // Sama nama & harga dg Gwalk
insertOption($db, $g11, 'Kuah Gulai Banjir Rempah', 3500, 'ON'); // Sama nama dg Gwalk, beda harga (3500 vs 2000)
insertOption($db, $g11, 'Kuah Rawon Hitam Pekat', 5000, 'OFF', 'Bumbu rawon sedang dimasak ulang');
linkGroupToMenus($db, $g11, 3, ['rawon', 'sop', 'soto', 'bebek', 'nasi']);

// Group 12: Tambahan Olahan Telur [A & C] (Nama sama dg Sambikerep)
$g12 = insertGroup($db, 3, 'Tambahan Olahan Telur', 0, 'Aneka pilihan olahan telur fresh bergizi');
insertOption($db, $g12, 'Telur Dadar Crispy', 6000, 'ON'); // Sama nama dg Sambikerep, beda harga (6000 vs 5000)
insertOption($db, $g12, 'Telur Ceplok Setengah Matang', 5000, 'ON'); // Sama nama & harga dg Sambikerep
insertOption($db, $g12, 'Telur Balado Pedas Manis', 7500, 'ON');
linkGroupToMenus($db, $g12, 3, ['nasi goreng', 'mie goreng', 'rawon', 'soto', 'kwetiau']);

// Group 13: Tingkat Kepedasan Cabai [A, B & C] (Nama beda variasi)
$g13 = insertGroup($db, 3, 'Tingkat Kepedasan Cabai', 1, 'Tentukan level pedas sambal racikan');
insertOption($db, $g13, 'Level 0: Tidak Pedas', 0, 'ON'); // Sama nama & harga dg A & B
insertOption($db, $g13, 'Level 1: Pedas Sedang', 0, 'ON'); // Sama nama & harga dg A & B
insertOption($db, $g13, 'Level 2: Pedas Nampol', 2500, 'ON'); // Sama nama dg A & B, harga beda lagi (2500 vs 2000 vs 3000)
insertOption($db, $g13, 'Level 3: Pedas Ekstrem Northwest', 5000, 'ON');
linkGroupToMenus($db, $g13, 3, ['ayam', 'bebek', 'nasi goreng', 'mie', 'udang']);

// Group 14: Pilihan Karbohidrat Tambahan [A, B & C] (Nama beda variasi)
$g14 = insertGroup($db, 3, 'Pilihan Karbohidrat Tambahan', 0, 'Ekstra karbohidrat porsi kenyang');
insertOption($db, $g14, 'Tambah Nasi Putih 1 Porsi', 6000, 'ON'); // Sama nama & harga dg Sambikerep (6000)
insertOption($db, $g14, 'Tambah Nasi Pulen Wangi', 8000, 'ON');
linkGroupToMenus($db, $g14, 3, ['ayam', 'bebek', 'udang', 'teriyaki', 'rawon']);

// Group 15: Topping Spesial Northwest [C Only]
$g15 = insertGroup($db, 3, 'Topping Spesial Northwest', 0, 'Topping taburan gurih renyah khas Northwest');
insertOption($db, $g15, 'Serundeng Kelapa Manis Gurih', 3000, 'ON');
insertOption($db, $g15, 'Bawang Goreng Brebes Krenyes', 4000, 'ON');
insertOption($db, $g15, 'Sambal Matah Bali Fresh', 4500, 'ON');
linkGroupToMenus($db, $g15, 3, ['bebek', 'ayam', 'udang', 'nasi goreng']);

echo "Done seeding modifiers! Summary:\n";
echo "Total Groups: " . $db->query("SELECT count(*) FROM modifier_groups")->fetchColumn() . "\n";
echo "Total Options: " . $db->query("SELECT count(*) FROM modifier_options")->fetchColumn() . "\n";
echo "Total Relations: " . $db->query("SELECT count(*) FROM menu_modifier_relations")->fetchColumn() . "\n";
