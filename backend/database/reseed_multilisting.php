<?php
$db = new PDO("sqlite:" . __DIR__ . "/foodmaster.sqlite");
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

// 1. Clear existing listings and menu items
$db->exec("DELETE FROM menu_platform_listings;");
$db->exec("DELETE FROM menu_items;");
$db->exec("DELETE FROM menu_modifier_relations;");

// Menu definitions for Sambikerep (47 items)
// Ensuring "Nasi Putih", "Nasi Pulen", "Udang Goreng", "Udang Goreng Mantap" exist
$itemsSBK = [
    ["Nasi Goreng Spesial", "Makanan Utama", 21000, 25000, "assets/img/nasgor.jpg"],
    ["Ayam Geprek Original", "Makanan Utama", 18000, 22000, "assets/img/ayam-geprek.jpg"],
    ["Mie Goreng Jawa", "Makanan Utama", 17000, 20000, "assets/img/mie-goreng.jpg"],
    ["Es Teh Manis", "Minuman", 4000, 5000, "assets/img/esteh.jpg"],
    ["Rice Bowl Beef Teriyaki", "Makanan Utama", 23000, 28000, "assets/img/ricebowl.jpg"],
    ["Bebek Goreng", "Makanan Utama", 27000, 32000, "assets/img/bebek.jpg"],
    ["Nasi Putih", "Makanan Tambahan", 4000, 5000, "assets/img/nasi.jpg"],
    ["Kentang Goreng", "Camilan", 12000, 15000, "assets/img/kentang.jpg"],
    ["Tahu Crispy", "Camilan", 10000, 12000, "assets/img/tahu.jpg"],
    ["Paket Ayam Hemat", "Makanan Utama", 21000, 25000, "assets/img/paket.jpg"],
    ["Teh Tarik", "Minuman", 8000, 10000, "assets/img/tehtarik.jpg"],
    ["Chicken Katsu", "Makanan Utama", 22000, 27000, "assets/img/katsu.jpg"],
    ["Sambal Matah", "Camilan / Ekstra", 5000, 5000, "assets/img/sambal.jpg"],
    ["Mie Ayam Bakso", "Makanan Utama", 19000, 23000, "assets/img/mie-goreng.jpg"],
    ["Ayam Geprek Mozarella", "Makanan Utama", 25000, 30000, "assets/img/ayam-geprek.jpg"],
    ["Es Jeruk Segar", "Minuman", 6000, 8000, "assets/img/lemontea.jpg"],
    ["Ayam Bakar Madu", "Makanan Utama", 21000, 26000, "assets/img/ayam-geprek.jpg"],
    ["Ayam Penyet Sambal Ijo", "Makanan Utama", 20000, 24000, "assets/img/ayam-geprek.jpg"],
    ["Ayam Goreng Lengkuas", "Makanan Utama", 19000, 23000, "assets/img/ayam-geprek.jpg"],
    ["Udang Goreng", "Makanan Utama", 25000, 30000, "assets/img/nasgor.jpg"],
    ["Udang Goreng Mantap", "Makanan Utama", 28000, 34000, "assets/img/nasgor.jpg"],
    ["Sop Buntut Sapi", "Makanan Utama", 38000, 45000, "assets/img/nasgor.jpg"],
    ["Rawon Daging Sapi", "Makanan Utama", 27000, 32000, "assets/img/nasgor.jpg"],
    ["Soto Ayam Lamongan", "Makanan Utama", 17000, 20000, "assets/img/nasgor.jpg"],
    ["Nasi Pulen", "Makanan Tambahan", 5000, 6000, "assets/img/nasi.jpg"],
    ["Kwetiau Goreng Sapi", "Makanan Utama", 23000, 27000, "assets/img/mie-goreng.jpg"],
    ["Bihun Goreng Ayam", "Makanan Utama", 19000, 22000, "assets/img/mie-goreng.jpg"],
    ["Capcay Goreng Seafood", "Makanan Utama", 22000, 26000, "assets/img/nasgor.jpg"],
    ["Fuyunghai Ayam", "Makanan Utama", 21000, 25000, "assets/img/nasgor.jpg"],
    ["Ayam Kuluyuk Asam Manis", "Makanan Utama", 24000, 28000, "assets/img/katsu.jpg"],
    ["Sate Ayam Madura (10 Tusuk)", "Makanan Utama", 24000, 28000, "assets/img/ayam-geprek.jpg"],
    ["Tahu Tempe Goreng", "Camilan", 6000, 8000, "assets/img/tahu.jpg"],
    ["Tempe Mendoan", "Camilan", 10000, 12000, "assets/img/tahu.jpg"],
    ["Bakwan Jagung (3 Pcs)", "Camilan", 8000, 10000, "assets/img/kentang.jpg"],
    ["Siomay Bandung (4 Pcs)", "Camilan", 15000, 18000, "assets/img/tahu.jpg"],
    ["Batagor Kuah/Kering", "Camilan", 15000, 18000, "assets/img/tahu.jpg"],
    ["Pisang Goreng Keju", "Camilan", 12000, 15000, "assets/img/kentang.jpg"],
    ["Roti Bakar Coklat Keju", "Camilan", 13000, 16000, "assets/img/kentang.jpg"],
    ["Es Kopi Susu Aren", "Minuman", 15000, 18000, "assets/img/tehtarik.jpg"],
    ["Es Cincau Gula Merah", "Minuman", 8000, 10000, "assets/img/esteh.jpg"],
    ["Es Campur Spesial", "Minuman", 15000, 18000, "assets/img/esteh.jpg"],
    ["Es Teler Durian", "Minuman", 18000, 22000, "assets/img/esteh.jpg"],
    ["Jus Alpukat Kocok", "Minuman", 15000, 18000, "assets/img/lemontea.jpg"],
    ["Jus Mangga Manis", "Minuman", 13000, 16000, "assets/img/lemontea.jpg"],
    ["Jus Jeruk Murni", "Minuman", 12000, 14000, "assets/img/lemontea.jpg"],
    ["Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/esteh.jpg"],
    ["Kerupuk Putih Kaleng", "Makanan Tambahan", 2000, 3000, "assets/img/nasi.jpg"]
];

$insertMenuStmt = $db->prepare("
    INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
    VALUES (:outlet_id, :name, :category, :price_offline, :price_online, :aggregate_status, :off_reason, :reminder_hours, :image_url)
");

$insertListingStmt = $db->prepare("
    INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
    VALUES (:menu_item_id, :platform, :custom_name, :status, :desired_status, :price, datetime('now', '-5 minutes'), :error_detail)
");

// Pemetaan nama menu berbeda-beda dan realistis ("jomplang jampling") di setiap saluran OFD
// Memastikan setiap saluran memiliki nama listing yang unik, tidak seragam
$platformNamesMap = [
    // 0: Nasi Goreng Spesial
    0 => [
        'gofood-1' => 'Nasi Goreng Spesial',
        'gofood-2' => 'Nasi Goreng Spesial Telur + Sosis',
        'grabfood-1' => 'Nasgor Spesial Mantap',
        'grabfood-2' => 'Nasi Goreng Ayam Spesial',
        'grabfood-3' => 'Nasi Goreng Spesial Surabaya',
        'shopeefood-1' => 'Nasi Goreng Spesial Komplit',
        'shopeefood-2' => 'Nasgor Spesial Jumbo',
        'shopeefood-3' => 'Nasi Goreng Spesial Pedas',
        'shopeefood-4' => 'Nasgor Spesial Seafood & Ayam',
        'shopeefood-5' => 'Nasi Goreng Spesial Nikmat'
    ],
    // 1: Ayam Geprek Original
    1 => [
        'gofood-1' => 'Ayam Geprek Original',
        'gofood-2' => 'Ayam Geprek Sambal Bawang Original',
        'grabfood-1' => 'Ayam Geprek Pedas Mantul',
        'grabfood-2' => 'Paket Ayam Geprek Ori',
        'grabfood-3' => 'Ayam Geprek Sambal Korek',
        'shopeefood-1' => 'Ayam Geprek Crispy Sambal Bawang',
        'shopeefood-2' => 'Ayam Geprek Level Pedas',
        'shopeefood-3' => 'Paket Geprek Original + Es Teh',
        'shopeefood-4' => 'Ayam Geprek Original Gurih',
        'shopeefood-5' => 'Ayam Geprek Cabe Bawang'
    ],
    // 2: Mie Goreng Jawa
    2 => [
        'gofood-1' => 'Mie Goreng Jawa',
        'gofood-2' => 'Bakmi Goreng Jawa Spesial',
        'grabfood-1' => 'Mie Goreng Tradisional Jawa',
        'grabfood-2' => 'Mie Kluntung / Goreng Jawa',
        'grabfood-3' => 'Mie Goreng Jawa Mantap',
        'shopeefood-1' => 'Mie Goreng Jawa Spesial Gurih',
        'shopeefood-2' => 'Mie Goreng Jawa Rasa Mantap',
        'shopeefood-3' => 'Bakmi Goreng Jawa Asli',
        'shopeefood-4' => 'Mie Goreng Jawa Bumbu Rempah',
        'shopeefood-5' => 'Mie Goreng Jawa Komplit'
    ],
    // 3: Es Teh Manis
    3 => [
        'gofood-1' => 'Es Teh Manis',
        'gofood-2' => 'Es Teh Manis Jumbo',
        'grabfood-1' => 'Es Teh Segar Manis',
        'grabfood-2' => 'Es Teh Manis Wangi Melati',
        'grabfood-3' => 'Es Teh Manis Porsi Besar',
        'shopeefood-1' => 'Es Teh Manis Racik Melati',
        'shopeefood-2' => 'Es Teh Jumbo Segar',
        'shopeefood-3' => 'Es Teh Manis Dingin',
        'shopeefood-4' => 'Es Teh Manis Jumbo Spesial',
        'shopeefood-5' => 'Es Teh Manis Legit'
    ],
    // 4: Rice Bowl Beef Teriyaki
    4 => [
        'gofood-1' => 'Rice Bowl Beef Teriyaki',
        'gofood-2' => 'Beef Teriyaki Rice Bowl Jepang',
        'grabfood-1' => 'Bowl Beef Teriyaki Lezat',
        'grabfood-2' => 'Rice Bowl Daging Sapi Teriyaki',
        'grabfood-3' => 'Rice Bowl Beef Teriyaki Spesial',
        'shopeefood-1' => 'Paket Beef Teriyaki + Nasi Hangat',
        'shopeefood-2' => 'Rice Bowl Daging Teriyaki Gurih',
        'shopeefood-3' => 'Bowl Sapi Teriyaki Mantap',
        'shopeefood-4' => 'Beef Teriyaki Rice Bowl',
        'shopeefood-5' => 'Rice Bowl Beef Teriyaki Komplit'
    ],
    // 5: Bebek Goreng (Beda nama di seluruh 10 saluran)
    5 => [
        'gofood-1' => 'Bebek Goreng',
        'gofood-2' => 'Bebek Goreng Gurih Empuk',
        'grabfood-1' => 'Bebek Goreng Kremes Renyah',
        'grabfood-2' => 'Bebek Goreng Sambal Bawang',
        'grabfood-3' => 'Bebek Rempah Surabaya',
        'shopeefood-1' => 'Bebek Goreng Sambal Ijo',
        'shopeefood-2' => 'Bebek Peking Goreng Crispy',
        'shopeefood-3' => 'Bebek Penyet Sambal Korek',
        'shopeefood-4' => 'Paket Bebek Hemat Komplit',
        'shopeefood-5' => 'Bebek Goreng Serundeng Gurih'
    ],
    // 6: Nasi Putih
    6 => [
        'gofood-1' => 'Nasi Putih',
        'gofood-2' => 'Nasi Putih Hangat',
        'grabfood-1' => 'Nasi Putih Porsi Pas',
        'grabfood-2' => 'Nasi Putih Pulen',
        'grabfood-3' => 'Nasi Putih Daun Jeruk',
        'shopeefood-1' => 'Nasi Pulen Hangat',
        'shopeefood-2' => 'Nasi Putih Pulen Spesial',
        'shopeefood-3' => 'Nasi Putih Porsi Kenyang',
        'shopeefood-4' => 'Nasi Putih Biasa',
        'shopeefood-5' => 'Nasi Putih Hangat Pulen'
    ],
    // 7: Kentang Goreng
    7 => [
        'gofood-1' => 'Kentang Goreng',
        'gofood-2' => 'French Fries Crispy Gurih',
        'grabfood-1' => 'Kentang Goreng Renyah',
        'grabfood-2' => 'French Fries Original',
        'grabfood-3' => 'Kentang Goreng Stik Gurih',
        'shopeefood-1' => 'Kentang Goreng Saus Sambal',
        'shopeefood-2' => 'French Fries Gurih Renyah',
        'shopeefood-3' => 'Kentang Goreng Krispi',
        'shopeefood-4' => 'French Fries Porsi Pas',
        'shopeefood-5' => 'Kentang Goreng Spesial'
    ],
    // 8: Tahu Crispy
    8 => [
        'gofood-1' => 'Tahu Crispy',
        'gofood-2' => 'Tahu Pong Crispy Gurih',
        'grabfood-1' => 'Tahu Goreng Crispy Renyah',
        'grabfood-2' => 'Tahu Crispy Pedas Gurih',
        'grabfood-3' => 'Tahu Crispy Tabur Bumbu',
        'shopeefood-1' => 'Tahu Walik Crispy Gurih',
        'shopeefood-2' => 'Tahu Crispy Renyah Mantap',
        'shopeefood-3' => 'Tahu Crispy Bumbu Bawang',
        'shopeefood-4' => 'Tahu Goreng Tepung Crispy',
        'shopeefood-5' => 'Tahu Crispy Cemilan'
    ],
    // 9: Paket Ayam Hemat
    9 => [
        'gofood-1' => 'Paket Ayam Hemat',
        'gofood-2' => 'Paket Puas Ayam Hemat',
        'grabfood-1' => 'Paket Kenyang Ayam Hemat',
        'grabfood-2' => 'Paket Hemat Ayam + Nasi + Es Teh',
        'grabfood-3' => 'Paket Super Hemat Ayam Goreng',
        'shopeefood-1' => 'Paket Hemat Ayam Goreng Lengkap',
        'shopeefood-2' => 'Paket Kenyang Mantap Ayam',
        'shopeefood-3' => 'Paket Hemat Ayam Nasi',
        'shopeefood-4' => 'Paket Murah Ayam + Nasi',
        'shopeefood-5' => 'Paket Hemat Puas Ayam Geprek'
    ],
    // 10: Teh Tarik
    10 => [
        'gofood-1' => 'Teh Tarik',
        'gofood-2' => 'Teh Tarik Aceh Asli Dingin',
        'grabfood-1' => 'Teh Tarik Melayu Creamy',
        'grabfood-2' => 'Es Teh Tarik Spesial',
        'grabfood-3' => 'Teh Tarik Manis Legit',
        'shopeefood-1' => 'Teh Tarik Dingin Segar',
        'shopeefood-2' => 'Es Teh Tarik Kental Manis',
        'shopeefood-3' => 'Teh Tarik Rasa Mantap',
        'shopeefood-4' => 'Es Teh Tarik Jumbo',
        'shopeefood-5' => 'Teh Tarik Asli'
    ],
    // 11: Chicken Katsu
    11 => [
        'gofood-1' => 'Chicken Katsu',
        'gofood-2' => 'Chicken Katsu Saus Teriyaki',
        'grabfood-1' => 'Katsu Ayam Crispy Gurih',
        'grabfood-2' => 'Chicken Katsu Ala Jepang',
        'grabfood-3' => 'Katsu Ayam Fillet Renyah',
        'shopeefood-1' => 'Chicken Katsu Rice Box',
        'shopeefood-2' => 'Paket Chicken Katsu Crispy',
        'shopeefood-3' => 'Chicken Katsu Fillet Renyah',
        'shopeefood-4' => 'Chicken Katsu Saus Barbeque',
        'shopeefood-5' => 'Katsu Ayam Saus Asam Manis'
    ],
    // 12: Sambal Matah
    12 => [
        'gofood-1' => 'Sambal Matah',
        'gofood-2' => 'Sambal Matah Khas Bali Segar',
        'grabfood-1' => 'Sambal Matah Kecombrang Gurih',
        'grabfood-2' => 'Extra Sambal Matah Bali',
        'grabfood-3' => 'Sambal Matah Pedas Segar',
        'shopeefood-1' => 'Sambal Matah Iris Segar',
        'shopeefood-2' => 'Sambal Matah Pedas Nikmat',
        'shopeefood-3' => 'Sambal Matah Fresh',
        'shopeefood-4' => 'Sambal Matah Asli',
        'shopeefood-5' => 'Sambal Matah Aroma Bawang'
    ],
    // 13: Mie Ayam Bakso
    13 => [
        'gofood-1' => 'Mie Ayam Bakso',
        'gofood-2' => 'Mie Ayam Bakso Urat Spesial',
        'grabfood-1' => 'Mie Ayam Pangsit & Bakso Sapi',
        'grabfood-2' => 'Mie Ayam Komplit Bakso',
        'grabfood-3' => 'Mie Ayam Kuah Bakso',
        'shopeefood-1' => 'Mie Ayam Bakso Kuah Gurih',
        'shopeefood-2' => 'Mie Ayam Jamur Bakso',
        'shopeefood-3' => 'Paket Mie Ayam + Bakso Halus',
        'shopeefood-4' => 'Mie Pangsit Bakso Sapi',
        'shopeefood-5' => 'Mie Ayam Bakso Porsi Kenyang'
    ],
    // 14: Ayam Geprek Mozarella
    14 => [
        'gofood-1' => 'Ayam Geprek Mozarella',
        'gofood-2' => 'Ayam Geprek Leleh Mozarella',
        'grabfood-1' => 'Ayam Geprek Keju Melted Mozarella',
        'grabfood-2' => 'Geprek Mozarella Pedas Mantap',
        'grabfood-3' => 'Ayam Geprek Keju Molor Spesial',
        'shopeefood-1' => 'Ayam Geprek Keju Molor Mozarella',
        'shopeefood-2' => 'Ayam Crispy Geprek Mozarella',
        'shopeefood-3' => 'Paket Geprek Keju Mozarella',
        'shopeefood-4' => 'Geprek Mozarella Double Cheese',
        'shopeefood-5' => 'Ayam Geprek Mozarella Mantul'
    ],
    // 15: Es Jeruk Segar
    15 => [
        'gofood-1' => 'Es Jeruk Segar',
        'gofood-2' => 'Es Jeruk Murni Peras',
        'grabfood-1' => 'Es Jeruk Segar Dingin',
        'grabfood-2' => 'Es Jeruk Peras Manis Asli',
        'grabfood-3' => 'Es Jeruk Jumbo Murni',
        'shopeefood-1' => 'Es Jeruk Peras Manis Segar',
        'shopeefood-2' => 'Es Jeruk Murni Tanpa Biji',
        'shopeefood-3' => 'Es Jeruk Manis Alami',
        'shopeefood-4' => 'Es Jeruk Peras Dingin Segar',
        'shopeefood-5' => 'Es Jeruk Segar Alami'
    ],
    // 16: Ayam Bakar Madu
    16 => [
        'gofood-1' => 'Ayam Bakar Madu',
        'gofood-2' => 'Ayam Bakar Madu Manis Gurih',
        'grabfood-1' => 'Ayam Panggang Madu Spesial',
        'grabfood-2' => 'Ayam Bakar Bumbu Madu Legit',
        'grabfood-3' => 'Ayam Bakar Madu Rempah Harum',
        'shopeefood-1' => 'Ayam Bakar Madu Pedas Manis',
        'shopeefood-2' => 'Paket Ayam Bakar Madu + Sambal',
        'shopeefood-3' => 'Ayam Bakar Madu Rempah',
        'shopeefood-4' => 'Ayam Panggang Madu Manis',
        'shopeefood-5' => 'Ayam Bakar Madu Komplit'
    ],
    // 17: Ayam Penyet Sambal Ijo
    17 => [
        'gofood-1' => 'Ayam Penyet Sambal Ijo',
        'gofood-2' => 'Ayam Penyet Cabe Ijo Gurih',
        'grabfood-1' => 'Ayam Penyet Ijo Mantap',
        'grabfood-2' => 'Ayam Penyet Pedas Cabai Hijau',
        'grabfood-3' => 'Ayam Penyet Sambal Cabe Ijo',
        'shopeefood-1' => 'Paket Ayam Penyet Sambal Ijo',
        'shopeefood-2' => 'Ayam Penyet Sambalado Ijo',
        'shopeefood-3' => 'Ayam Penyet Sambal Hijau Segar',
        'shopeefood-4' => 'Ayam Penyet Cabe Ijo Pedas',
        'shopeefood-5' => 'Ayam Penyet Ijo Spesial'
    ],
    // 18: Ayam Goreng Lengkuas
    18 => [
        'gofood-1' => 'Ayam Goreng Lengkuas',
        'gofood-2' => 'Ayam Goreng Bumbu Lengkuas Serundeng',
        'grabfood-1' => 'Ayam Lengkuas Gurih Empuk',
        'grabfood-2' => 'Ayam Goreng Tabur Serundeng Lengkuas',
        'grabfood-3' => 'Ayam Lengkuas Gurih Rempah',
        'shopeefood-1' => 'Ayam Goreng Rempah Lengkuas',
        'shopeefood-2' => 'Ayam Lengkuas Asli Gurih',
        'shopeefood-3' => 'Ayam Goreng Gurih Bumbu Lengkuas',
        'shopeefood-4' => 'Ayam Lengkuas Sambal Terasi',
        'shopeefood-5' => 'Ayam Goreng Lengkuas Tradisional'
    ],
    // 19: Udang Goreng
    19 => [
        'gofood-1' => 'Udang Goreng',
        'gofood-2' => 'Udang Goreng Renyah Gurih',
        'grabfood-1' => 'Udang Goreng Tepung Crispy',
        'grabfood-2' => 'Udang Goreng Saus Mentega',
        'grabfood-3' => 'Udang Goreng Mantap',
        'shopeefood-1' => 'Udang Goreng Tepung Renyah',
        'shopeefood-2' => 'Udang Crispy Gurih Lezat',
        'shopeefood-3' => 'Udang Goreng Spesial',
        'shopeefood-4' => 'Udang Goreng Saus Tiram',
        'shopeefood-5' => 'Udang Goreng Krispi Renyah'
    ],
    // 20: Udang Goreng Mantap
    20 => [
        'gofood-2' => 'Udang Goreng Saus Mantap',
        'grabfood-1' => 'Udang Goreng Super Mantap',
        'grabfood-2' => 'Udang Goreng Mantap Jumbo',
        'grabfood-3' => 'Udang Goreng Mentega Mantap',
        'shopeefood-1' => 'Udang Goreng Saus Asam Manis Mantap',
        'shopeefood-2' => 'Udang Goreng Tepung Mantap Crispy',
        'shopeefood-3' => 'Udang Goreng Mantap Porsi Puas',
        'shopeefood-4' => 'Udang Bakar Saus Mantap',
        'shopeefood-5' => 'Udang Goreng Bumbu Mantap'
    ],
    // 21: Sop Buntut Sapi
    21 => [
        'gofood-2' => 'Sop Buntut Sapi Kuah Rempah',
        'grabfood-1' => 'Sop Buntut Sapi Spesial Empuk',
        'grabfood-2' => 'Sop Buntut Kuah Rempah Bening',
        'grabfood-3' => 'Sop Buntut Daging Sapi Lembut',
        'shopeefood-1' => 'Paket Sop Buntut Sapi Istimewa',
        'shopeefood-2' => 'Sop Buntut Gurih Segar',
        'shopeefood-3' => 'Sop Buntut Daging Tebal',
        'shopeefood-4' => 'Sop Buntut Kuah Bening',
        'shopeefood-5' => 'Sop Buntut Sapi Porsi Puas'
    ],
    // 22: Rawon Daging Sapi
    22 => [
        'gofood-2' => 'Rawon Daging Sapi Surabaya Asli',
        'grabfood-1' => 'Rawon Daging Kuah Hitam Gurih',
        'grabfood-2' => 'Rawon Sapi Surabaya Komplit',
        'grabfood-3' => 'Rawon Daging Kluwek Gurih',
        'shopeefood-1' => 'Nasi Rawon Daging Komplit Sambal Terasi',
        'shopeefood-2' => 'Rawon Daging Bumbu Kluwek Gurih',
        'shopeefood-3' => 'Rawon Daging Sapi Empuk',
        'shopeefood-4' => 'Rawon Daging Sapi Kuah Hitam',
        'shopeefood-5' => 'Rawon Sapi Khas Jawa Timur'
    ],
    // 23: Soto Ayam Lamongan
    23 => [
        'gofood-2' => 'Soto Ayam Koya Gurih Lamongan',
        'grabfood-1' => 'Soto Lamongan Kuah Kuning Mantap',
        'grabfood-2' => 'Soto Ayam Bumbu Koya Spesial',
        'grabfood-3' => 'Soto Lamongan Asli Tabur Koya',
        'shopeefood-1' => 'Nasi Soto Ayam Lamongan Komplit Koya',
        'shopeefood-2' => 'Soto Ayam Kuah Sedap Lamongan',
        'shopeefood-3' => 'Soto Lamongan Koya Renyah',
        'shopeefood-4' => 'Soto Ayam Khas Lamongan',
        'shopeefood-5' => 'Soto Ayam Lamongan Porsi Kenyang'
    ],
    // 24: Nasi Pulen
    24 => [
        'gofood-2' => 'Nasi Putih Pulen Wangi',
        'grabfood-1' => 'Nasi Pulen Spesial',
        'grabfood-2' => 'Nasi Pulen Hangat Harum',
        'grabfood-3' => 'Nasi Pulen Daun Pandan',
        'shopeefood-1' => 'Nasi Pulen Pandan Wangi',
        'shopeefood-2' => 'Nasi Putih Pulen Wangi Daun Jeruk',
        'shopeefood-3' => 'Nasi Pulen Daun Pandan Harum',
        'shopeefood-4' => 'Nasi Pulen Porsi Jumbo',
        'shopeefood-5' => 'Nasi Putih Pulen Wangi'
    ],
    // 25: Kwetiau Goreng Sapi
    25 => [
        'gofood-2' => 'Kwetiau Sapi Goreng Spesial',
        'grabfood-1' => 'Kwetiau Goreng Daging Sapi Lezat',
        'grabfood-2' => 'Kwetiau Goreng Sapi Penang',
        'grabfood-3' => 'Kwetiau Sapi Bumbu Gurih',
        'shopeefood-1' => 'Kwetiau Goreng Sapi Komplit Telur',
        'shopeefood-2' => 'Kwetiau Sapi Goreng Gurih',
        'shopeefood-3' => 'Kwetiau Goreng Daging Sapi',
        'shopeefood-4' => 'Kwetiau Goreng Sapi Mantul',
        'shopeefood-5' => 'Kwetiau Sapi Porsi Kenyang'
    ]
];

function getCustomPlatformName($itemIndex, $baseName, $platform, $platformNamesMap) {
    // Menu yang namanya SAMA PERSIS di seluruh saluran (Kelompok yang dibuat Sistem)
    // Sesuai aturan user: jika namanya sama persis (atau hanya beda kapital), sistem otomatis mengelompokkannya
    $exactSameNameIndices = [2, 3, 4, 5, 7, 8, 10, 18];
    if (in_array($itemIndex, $exactSameNameIndices)) {
        if ($itemIndex === 5) { // Bebek Goreng (variasi kapitalisasi sesuai screenshot user)
            if ($platform === 'gofood-2' || $platform === 'grabfood-2') return 'BEBEK GORENG';
            if ($platform === 'shopeefood-2') return 'bebek goreng';
            return 'Bebek Goreng';
        }
        return $baseName;
    }

    if (isset($platformNamesMap[$itemIndex][$platform])) {
        return $platformNamesMap[$itemIndex][$platform];
    }
    // Variasi penamaan otomatis realistis per OFD jika tidak ada di pemetaan khusus
    if ($platform === 'gofood-1') return $baseName;
    if ($platform === 'gofood-2') return $baseName . ' Gurih Spesial';
    if ($platform === 'grabfood-1') return $baseName . ' Renyah Mantap';
    if ($platform === 'grabfood-2') return 'Paket ' . $baseName . ' Puas';
    if ($platform === 'grabfood-3') return $baseName . ' Porsi Jumbo';
    if ($platform === 'shopeefood-1') return $baseName . ' Komplit';
    if ($platform === 'shopeefood-2') return $baseName . ' Lezat Mantul';
    if ($platform === 'shopeefood-3') return 'Paket ' . $baseName . ' Hemat';
    if ($platform === 'shopeefood-4') return $baseName . ' Nikmat Rasa Asli';
    if ($platform === 'shopeefood-5') return $baseName . ' Spesial Surabaya';
    return $baseName;
}

function seedOutletListings($db, $outletId, $platformsConfig, $itemsSBK, $platformNamesMap, $priceDelta = 0) {
    $insertMenuStmt = $db->prepare("
        INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
        VALUES (:outlet_id, :name, :category, :price_offline, :price_online, :aggregate_status, :off_reason, :reminder_hours, :image_url)
    ");

    $insertListingStmt = $db->prepare("
        INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
        VALUES (:menu_item_id, :platform, :custom_name, :status, :desired_status, :price, datetime('now', '-5 minutes'), :error_detail)
    ");

    $createdMenuMap = []; // norm_name => menu_item_id

    foreach ($platformsConfig as $plat => $count) {
        for ($i = 0; $i < $count; $i++) {
            $baseItem = $itemsSBK[$i];
            $customName = getCustomPlatformName($i, $baseItem[0], $plat, $platformNamesMap);
            $normName = strtolower(trim($customName));
            $price = $baseItem[3] + $priceDelta;

            // Status logic
            $status = 'ON';
            $err = null;
            if ($i === 5) { // Bebek Goreng
                $status = 'OFF';
                $err = 'Bahan baku bebek habis dari supplier';
            } elseif ($i === 9 && in_array($plat, ['gofood-2', 'shopeefood-3', 'grabfood-3'])) {
                $status = 'OFF';
                $err = 'Antrean kitchen penuh';
            } elseif ($i === 22 && in_array($plat, ['shopeefood-1', 'shopeefood-2', 'grabfood-1'])) { // Rawon
                $status = 'OFF';
                $err = 'Daging rawon habis';
            } elseif ($i === 34 && $plat === 'shopeefood-1') { // Siomay
                $status = 'OFF';
                $err = 'Bumbu kacang habis';
            } elseif ($i === 41 && in_array($plat, ['shopeefood-1', 'shopeefood-3'])) { // Es Teler
                $status = 'OFF';
                $err = 'Durian habis';
            }

            // Setiap nama berbeda dipisahkan menjadi kartu menu_items tersendiri!
            if (!isset($createdMenuMap[$normName])) {
                $insertMenuStmt->execute([
                    ':outlet_id' => $outletId,
                    ':name' => $customName,
                    ':category' => $baseItem[1],
                    ':price_offline' => $baseItem[2],
                    ':price_online' => $price,
                    ':aggregate_status' => $status,
                    ':off_reason' => $err,
                    ':reminder_hours' => 1,
                    ':image_url' => $baseItem[4]
                ]);
                $createdMenuMap[$normName] = (int)$db->lastInsertId();
            }

            $menuId = $createdMenuMap[$normName];

            $insertListingStmt->execute([
                ':menu_item_id' => $menuId,
                ':platform' => $plat,
                ':custom_name' => $customName,
                ':status' => $status,
                ':desired_status' => $status,
                ':price' => $price,
                ':error_detail' => $err
            ]);
        }
    }

    return $createdMenuMap;
}

// 1. Sambikerep (Outlet 1)
$sbkPlatforms = [
    'gofood-1' => 19,
    'gofood-2' => 26,
    'shopeefood-1' => 47,
    'shopeefood-2' => 38,
    'shopeefood-3' => 42
];
$sbkCreated = seedOutletListings($db, 1, $sbkPlatforms, $itemsSBK, $platformNamesMap, 0);

// Insert Modifier Relations for Sambikerep
$relStmt = $db->prepare("INSERT INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)");
$sbkAyam = $db->query("SELECT id FROM menu_items WHERE outlet_id = 1 AND name LIKE '%Ayam Geprek Original%' LIMIT 1")->fetchColumn();
if ($sbkAyam) {
    $relStmt->execute([$sbkAyam, 1]); // Ayam Geprek Original -> Pilihan Sambal Minang
    $relStmt->execute([$sbkAyam, 2]); // Ayam Geprek Original -> Tambahan Telur
}
$sbkPaket = $db->query("SELECT id FROM menu_items WHERE outlet_id = 1 AND name LIKE '%Paket Ayam Hemat%' LIMIT 1")->fetchColumn();
if ($sbkPaket) {
    $relStmt->execute([$sbkPaket, 1]); // Paket Ayam Hemat -> Pilihan Sambal Minang
}

// 2. Gwalk (Outlet 2)
$gwkPlatforms = [
    'grabfood-1' => 24,
    'grabfood-2' => 31,
    'grabfood-3' => 18,
    'shopeefood-1' => 43,
    'shopeefood-2' => 29,
    'shopeefood-3' => 37
];
$gwkCreated = seedOutletListings($db, 2, $gwkPlatforms, $itemsSBK, $platformNamesMap, 2000);

// 3. Northwest (Outlet 3)
$nwpPlatforms = [
    'gofood-1' => 21,
    'gofood-2' => 28,
    'grabfood-1' => 26,
    'grabfood-2' => 33,
    'grabfood-3' => 19,
    'shopeefood-1' => 45,
    'shopeefood-2' => 38,
    'shopeefood-3' => 35,
    'shopeefood-4' => 22,
    'shopeefood-5' => 30
];
$nwpCreated = seedOutletListings($db, 3, $nwpPlatforms, $itemsSBK, $platformNamesMap, 3000);

echo "Successfully reseeded multi-listings with separated distinct menu cards!\n";

// Reseed rich varied modifiers
require_once __DIR__ . '/seed_modifiers.php';
