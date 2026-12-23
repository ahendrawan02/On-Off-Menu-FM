import sqlite3
from datetime import datetime

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Update outlets table with exact owner scenario:
# Outlet 1: Sambikerep (Bakso Mas Rian)
# Outlet 2: Gwalk (Penyetan Uwenak) -> As requested: "outlet gwalk topiknya adalah penyetan"
# Outlet 3: Northwest (Golden Wok Chinese Food)
c.execute("""
UPDATE outlets SET 
    resto_name = 'Bakso Sapi & Cuanki Mas Rian', 
    outlet_name = 'Bakso Mas Rian - Sambikerep', 
    theme = 'Bakso' 
WHERE id = 1;
""")

c.execute("""
UPDATE outlets SET 
    resto_name = 'Waroenk Penyetan Uwenak', 
    outlet_name = 'Penyetan Uwenak - Gwalk Citraland', 
    theme = 'Penyetan' 
WHERE id = 2;
""")

c.execute("""
UPDATE outlets SET 
    resto_name = 'Depot Oriental Golden Wok', 
    outlet_name = 'Golden Wok Chinese Food - Northwest Pakuwon', 
    theme = 'Chinese Food' 
WHERE id = 3;
""")

# 2. Clear menu items, listings, and modifiers for all 3 outlets
c.execute("DELETE FROM menu_platform_listings WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (1, 2, 3));")
c.execute("DELETE FROM menu_modifier_relations WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (1, 2, 3));")
c.execute("DELETE FROM menu_items WHERE outlet_id IN (1, 2, 3);")
c.execute("DELETE FROM modifier_options WHERE modifier_group_id IN (SELECT id FROM modifier_groups WHERE outlet_id IN (1, 2, 3));")
c.execute("DELETE FROM modifier_groups WHERE outlet_id IN (1, 2, 3);")

print("Cleared existing menus and modifiers for outlets 1, 2, 3.")

# 3. Platforms standard
platforms = [
    ("gofood-1", "GoFood", "#E2211C", 1),
    ("grabfood-1", "GrabFood", "#00B14F", 1),
    ("shopeefood-1", "ShopeeFood", "#EAB308", 1)
]
for p_code, p_name, p_color, is_conn in platforms:
    c.execute("""
        INSERT OR REPLACE INTO platforms (code, name, color, is_connected)
        VALUES (?, ?, ?, ?)
    """, (p_code, p_name, p_color, is_conn))

# Helper to insert menu item and listings
def insert_item(outlet_id, name, category, p_off, p_on, image, listings_data, agg_status="ON", off_reason=None):
    c.execute("""
        INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    """, (outlet_id, name, category, p_off, p_on, agg_status, off_reason, image))
    menu_id = c.lastrowid
    
    for (plat, custom_name, p_price, status, err) in listings_data:
        c.execute("""
            INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
            VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-2 minutes'), ?)
        """, (menu_id, plat, custom_name, status, status, p_price, err))
    return menu_id


# ==============================================================================
# OUTLET 2: GWALK CITRALAND (PENYETAN UWENAK)
# ==============================================================================
# A. Menu Sama Persis Antar OFD (Kelompok Sistem / Multi-Listing)
#    Nama menu sama persis di GoFood, GrabFood, dan ShopeeFood
penyetan_identical = [
    ("Es Teh Manis Segar", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Es Jeruk Murni Peras", "Minuman", 6000, 8000, "assets/img/es-teh.jpg"),
    ("Nasi Putih Pulen Wangi", "Makanan Tambahan", 4000, 5000, "assets/img/nasi.jpg"),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Kerupuk Kaleng Putih", "Makanan Tambahan", 2000, 3000, "assets/img/nasi.jpg"),
    ("Sambal Bawang Ekstra Cup", "Lauk & Sayur", 3000, 4000, "assets/img/katsu.jpg"),
    ("Tahu Goreng Gurih (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg"),
    ("Tempe Goreng Crispy (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg"),
    ("Terong Goreng Penyet Sambal Bawang", "Lauk & Sayur", 9000, 11000, "assets/img/katsu.jpg"),
    ("Kol Goreng Gurih Krispi", "Lauk & Sayur", 6000, 8000, "assets/img/katsu.jpg"),
    ("Es Sinom Segar Asli Surabaya", "Minuman", 7000, 9000, "assets/img/es-teh.jpg"),
    ("Teh Hangat Tawar", "Minuman", 3000, 4000, "assets/img/es-teh.jpg")
]

for name, cat, p_off, p_on, img in penyetan_identical:
    listings = [
        ("gofood-1", name, p_on, "ON", None),
        ("grabfood-1", name, p_on, "ON", None),
        ("shopeefood-1", name, p_on, "ON", None)
    ]
    insert_item(2, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling Antar OFD (Untuk Kelompok Manual)
#    Hidangan yang sama, tetapi nama terdaftar di GoFood, GrabFood, ShopeeFood berbeda
penyetan_jomplang_groups = [
    {
        "group_name": "Ayam Penyet Sambal Korek",
        "category": "Makanan Utama",
        "price_off": 21000,
        "price_on": 26000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Ayam Penyet Sambel Korek Super Pedas", "gofood-1", 26000, "ON"),
            ("Paket Ayam Goreng Penyet Sambal Korek", "grabfood-1", 26000, "ON"),
            ("Ayam Penyet Sambal Korek Jumbo", "shopeefood-1", 26000, "ON")
        ]
    },
    {
        "group_name": "Bebek Goreng Kremes",
        "category": "Makanan Utama",
        "price_off": 30000,
        "price_on": 36000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Bebek Goreng Kremes Gurih Renyah", "gofood-1", 36000, "ON"),
            ("Bebek Kremes Spesial Sambal Bawang", "grabfood-1", 36000, "ON"),
            ("Bebek Goreng Krispi Kremesan", "shopeefood-1", 36000, "ON")
        ]
    },
    {
        "group_name": "Lele Penyet Lamongan",
        "category": "Makanan Utama",
        "price_off": 16000,
        "price_on": 20000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Lele Penyet Sambal Lamongan (Isi 2)", "gofood-1", 20000, "ON"),
            ("Paket Lele Goreng Crispy Penyet", "grabfood-1", 20000, "ON"),
            ("Lele Terbang Penyet Pedas Nampol", "shopeefood-1", 20000, "ON")
        ]
    },
    {
        "group_name": "Ayam Bakar Madu",
        "category": "Makanan Utama",
        "price_off": 22000,
        "price_on": 27000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Ayam Bakar Madu Manis Gurih", "gofood-1", 27000, "ON"),
            ("Ayam Panggang Madu Pedas Spesial", "grabfood-1", 27000, "ON"),
            ("Ayam Bakar Kecap Madu Legit", "shopeefood-1", 27000, "ON")
        ]
    },
    {
        "group_name": "Telur Dadar Crispy Penyet",
        "category": "Makanan Utama",
        "price_off": 12000,
        "price_on": 15000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Telur Dadar Crispy Sambal Bawang", "gofood-1", 15000, "ON"),
            ("Penyetan Telur Dadar Gobal Gabul", "grabfood-1", 15000, "ON"),
            ("Telur Dadar Penyet Pedas Mantap", "shopeefood-1", 15000, "ON")
        ]
    }
]

for grp in penyetan_jomplang_groups:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(2, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang di OFD A Ada, Namun di OFD B Tidak Ada (Single / Dual Platform)
penyetan_partial = [
    # 1. HANYA ADA DI GOFOOD
    ("[Promo GoFood] Paket Pasti Kenyang Ayam Penyet + Es Teh", "Makanan Utama", 23000, 28000, "assets/img/ayam-goreng.jpg", [
        ("gofood-1", "[Promo GoFood] Paket Pasti Kenyang Ayam Penyet + Es Teh", 28000, "ON", None)
    ]),
    ("GoFood Exclusive: Nasi Kulit Crispy Penyet Sambal Bawang", "Makanan Utama", 15000, 19000, "assets/img/ayam-goreng.jpg", [
        ("gofood-1", "GoFood Exclusive: Nasi Kulit Crispy Penyet Sambal Bawang", 19000, "ON", None)
    ]),

    # 2. HANYA ADA DI GRABFOOD
    ("[Grab Hemat Juara] Paket Lele Penyet + Nasi Uduk Gurih", "Makanan Utama", 18000, 22000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "[Grab Hemat Juara] Paket Lele Penyet + Nasi Uduk Gurih", 22000, "ON", None)
    ]),
    ("GrabFood Jumbo Feast: Bebek Penyet Double Porsi + 2 Teh", "Makanan Utama", 56000, 68000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "GrabFood Jumbo Feast: Bebek Penyet Double Porsi + 2 Teh", 68000, "ON", None)
    ]),

    # 3. HANYA ADA DI SHOPEEFOOD
    ("[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", "Makanan Utama", 11000, 14000, "assets/img/nasgor.jpg", [
        ("shopeefood-1", "[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", 14000, "ON", None)
    ]),
    ("ShopeeFood Flash Sale: Ampela Ati Penyet Krispi", "Makanan Utama", 13000, 16000, "assets/img/ayam-goreng.jpg", [
        ("shopeefood-1", "ShopeeFood Flash Sale: Ampela Ati Penyet Krispi", 16000, "ON", None)
    ]),

    # 4. ADA DI GOFOOD & GRABFOOD (TIDAK ADA DI SHOPEEFOOD)
    ("Cah Kangkung Belacan Terasi Hotplate", "Lauk & Sayur", 14000, 18000, "assets/img/katsu.jpg", [
        ("gofood-1", "Cah Kangkung Belacan Terasi Hotplate", 18000, "ON", None),
        ("grabfood-1", "Cah Kangkung Belacan Terasi Hotplate", 18000, "ON", None)
    ]),
    ("Empal Sapi Penyet Gurih Empuk", "Makanan Utama", 26000, 32000, "assets/img/ayam-goreng.jpg", [
        ("gofood-1", "Empal Sapi Penyet Gurih Empuk", 32000, "ON", None),
        ("grabfood-1", "Empal Sapi Penyet Gurih Empuk", 32000, "ON", None)
    ]),

    # 5. ADA DI GRABFOOD & SHOPEEFOOD (TIDAK ADA DI GOFOOD)
    ("Sayur Asem Segar Khas Jawa Timur", "Lauk & Sayur", 9000, 12000, "assets/img/katsu.jpg", [
        ("grabfood-1", "Sayur Asem Segar Khas Jawa Timur", 12000, "ON", None),
        ("shopeefood-1", "Sayur Asem Segar Khas Jawa Timur", 12000, "ON", None)
    ]),
    ("Bebek Sinjay Bumbu Hitam Penyet", "Makanan Utama", 31000, 38000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "Bebek Sinjay Bumbu Hitam Penyet", 38000, "ON", None),
        ("shopeefood-1", "Bebek Sinjay Bumbu Hitam Penyet", 38000, "ON", None)
    ]),

    # 6. ADA DI GOFOOD & SHOPEEFOOD (TIDAK ADA DI GRABFOOD)
    ("Penyetan Ikan Gurame Goreng Kipas Terbang", "Makanan Utama", 38000, 45000, "assets/img/ayam-goreng.jpg", [
        ("gofood-1", "Penyetan Ikan Gurame Goreng Kipas Terbang", 45000, "ON", None),
        ("shopeefood-1", "Penyetan Ikan Gurame Goreng Kipas Terbang", 45000, "ON", None)
    ]),
    ("Nasi Uduk Komplit Sambal Terasi", "Makanan Tambahan", 8000, 10000, "assets/img/nasi.jpg", [
        ("gofood-1", "Nasi Uduk Komplit Sambal Terasi", 10000, "ON", None),
        ("shopeefood-1", "Nasi Uduk Komplit Sambal Terasi", 10000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in penyetan_partial:
    insert_item(2, name, cat, p_off, p_on, img, listings, "ON")

print("Seeded Outlet 2 (Gwalk - Penyetan) successfully.")


# ==============================================================================
# OUTLET 1: SAMBIKEREP (BAKSO SAPI & CUANKI MAS RIAN)
# ==============================================================================
# A. Menu Sama Persis Antar OFD
bakso_identical = [
    ("Es Teh Manis Segar", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Es Jeruk Manis Peras", "Minuman", 6000, 8000, "assets/img/es-teh.jpg"),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Pangsit Goreng Renyah (Isi 3)", "Makanan Tambahan", 7000, 9000, "assets/img/nasgor.jpg"),
    ("Siomay Kukus Ikan Tenggiri (Isi 2)", "Makanan Tambahan", 6000, 8000, "assets/img/nasgor.jpg"),
    ("Tahu Bakso Kuah Kaldu Sapi", "Makanan Tambahan", 6000, 8000, "assets/img/nasgor.jpg"),
    ("Lontong Daun Pisang", "Makanan Tambahan", 3000, 4000, "assets/img/nasi.jpg")
]

for name, cat, p_off, p_on, img in bakso_identical:
    listings = [
        ("gofood-1", name, p_on, "ON", None),
        ("grabfood-1", name, p_on, "ON", None),
        ("shopeefood-1", name, p_on, "ON", None)
    ]
    insert_item(1, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling Antar OFD (Kelompok Manual)
bakso_jomplang_groups = [
    {
        "group_name": "Bakso Campur Halus & Urat",
        "category": "Makanan Utama",
        "price_off": 19000,
        "price_on": 24000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Bakso Campur Daging Sapi Kuah Kaldu", "gofood-1", 24000, "ON"),
            ("Paket Bakso Campur Halus Urat Spesial", "grabfood-1", 24000, "ON"),
            ("Bakso Campur Komplit Sapi Asli", "shopeefood-1", 24000, "ON")
        ]
    },
    {
        "group_name": "Bakso Urat Jumbo Sapi",
        "category": "Makanan Utama",
        "price_off": 22000,
        "price_on": 27000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Bakso Urat Jumbo Gurih Kenyal", "gofood-1", 27000, "ON"),
            ("Bakso Urat Sapi Spesial Jumbo Mas Rian", "grabfood-1", 27000, "ON"),
            ("Bakso Urat Jumbo Daging Asli Mantap", "shopeefood-1", 27000, "ON")
        ]
    },
    {
        "group_name": "Cuanki Bandung Komplit",
        "category": "Makanan Utama",
        "price_off": 18000,
        "price_on": 22000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Cuanki Bandung Kuah Gurih Asli", "gofood-1", 22000, "ON"),
            ("Paket Cuanki Lidah Siomay Kering Bandung", "grabfood-1", 22000, "ON"),
            ("Cuanki Bandung Komplit Spesial", "shopeefood-1", 22000, "ON")
        ]
    }
]

for grp in bakso_jomplang_groups:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(1, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang di OFD A Ada, Namun di OFD B Tidak Ada
bakso_partial = [
    ("[GoFood Combo] Bakso Urat Jumbo + Es Teler Mas Rian", "Makanan Utama", 28000, 35000, "assets/img/nasgor.jpg", [
        ("gofood-1", "[GoFood Combo] Bakso Urat Jumbo + Es Teler Mas Rian", 35000, "ON", None)
    ]),
    ("[GrabFood Big Order] Pesta Bakso 4 Porsi + Pangsit Renyah", "Makanan Utama", 7500, 92000, "assets/img/nasgor.jpg", [
        ("grabfood-1", "[GrabFood Big Order] Pesta Bakso 4 Porsi + Pangsit Renyah", 92000, "ON", None)
    ]),
    ("[Shopee Murah Lebay] Bakso Aci Cuanki Pedas Gurih", "Makanan Utama", 12000, 16000, "assets/img/nasgor.jpg", [
        ("shopeefood-1", "[Shopee Murah Lebay] Bakso Aci Cuanki Pedas Gurih", 16000, "ON", None)
    ]),
    ("Bakso Telur Ayam Utuh Kuah Kaldu", "Makanan Utama", 21000, 26000, "assets/img/nasgor.jpg", [
        ("gofood-1", "Bakso Telur Ayam Utuh Kuah Kaldu", 26000, "ON", None),
        ("grabfood-1", "Bakso Telur Ayam Utuh Kuah Kaldu", 26000, "ON", None)
    ]),
    ("Mie Ayam Bakso Urat Spesial Mas Rian", "Makanan Utama", 20000, 25000, "assets/img/mie-goreng.jpg", [
        ("grabfood-1", "Mie Ayam Bakso Urat Spesial Mas Rian", 25000, "ON", None),
        ("shopeefood-1", "Mie Ayam Bakso Urat Spesial Mas Rian", 25000, "ON", None)
    ]),
    ("Bakso Keju Mozarella Lumer Molor", "Makanan Utama", 23000, 29000, "assets/img/nasgor.jpg", [
        ("gofood-1", "Bakso Keju Mozarella Lumer Molor", 29000, "ON", None),
        ("shopeefood-1", "Bakso Keju Mozarella Lumer Molor", 29000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in bakso_partial:
    insert_item(1, name, cat, p_off, p_on, img, listings, "ON")

print("Seeded Outlet 1 (Sambikerep - Bakso) successfully.")


# ==============================================================================
# OUTLET 3: NORTHWEST (DEPOT ORIENTAL GOLDEN WOK - CHINESE FOOD)
# ==============================================================================
# A. Menu Sama Persis Antar OFD
chinese_identical = [
    ("Nasi Putih Wangi Melati", "Makanan Tambahan", 5000, 6000, "assets/img/nasi.jpg"),
    ("Es Teh Tawar / Manis", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Es Liang Teh Herbal Dingin", "Minuman", 8000, 10000, "assets/img/es-teh.jpg"),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Siomay Dimsum Ayam Udang (Isi 4)", "Makanan Tambahan", 18000, 22000, "assets/img/nasgor.jpg"),
    ("Hakau Udang Kukus (Isi 3)", "Makanan Tambahan", 20000, 24000, "assets/img/nasgor.jpg")
]

for name, cat, p_off, p_on, img in chinese_identical:
    listings = [
        ("gofood-1", name, p_on, "ON", None),
        ("grabfood-1", name, p_on, "ON", None),
        ("shopeefood-1", name, p_on, "ON", None)
    ]
    insert_item(3, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling Antar OFD (Kelompok Manual)
chinese_jomplang_groups = [
    {
        "group_name": "Nasi Goreng Yang Chow",
        "category": "Makanan Utama",
        "price_off": 28000,
        "price_on": 34000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Nasgor Yang Chow Oriental Spesial", "gofood-1", 34000, "ON"),
            ("Yang Chow Fried Rice Special Golden Wok", "grabfood-1", 34000, "ON"),
            ("Nasi Goreng Yang Chow Porsi Kenyang", "shopeefood-1", 34000, "ON")
        ]
    },
    {
        "group_name": "Fuyunghai Kepiting Saus Asam Manis",
        "category": "Makanan Utama",
        "price_off": 32000,
        "price_on": 38000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Fuyunghai Kepiting Gurih Saus Merah", "gofood-1", 38000, "ON"),
            ("Crab Meat Egg Fuyunghai Special", "grabfood-1", 38000, "ON"),
            ("Fuyunghai Kepiting Tebal Saus Tomat Nanas", "shopeefood-1", 38000, "ON")
        ]
    },
    {
        "group_name": "Koloke Ayam Saus Nanas",
        "category": "Makanan Utama",
        "price_off": 30000,
        "price_on": 36000,
        "image": "assets/img/katsu.jpg",
        "variants": [
            ("Koloke Ayam Crispy Saus Nanas Segar", "gofood-1", 36000, "ON"),
            ("Sweet & Sour Crispy Chicken Koloke", "grabfood-1", 36000, "ON"),
            ("Ayam Koloke Renyah Asam Manis Nanas", "shopeefood-1", 36000, "ON")
        ]
    }
]

for grp in chinese_jomplang_groups:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(3, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang di OFD A Ada, Namun di OFD B Tidak Ada
chinese_partial = [
    ("[GoFood Family Feast] Paket Oriental 3 Menu Pilihan", "Makanan Utama", 78000, 95000, "assets/img/nasgor.jpg", [
        ("gofood-1", "[GoFood Family Feast] Paket Oriental 3 Menu Pilihan", 95000, "ON", None)
    ]),
    ("[GrabFood Wok Feast] Nasi Goreng Seafood Jumbo + Dimsum", "Makanan Utama", 42000, 52000, "assets/img/nasgor.jpg", [
        ("grabfood-1", "[GrabFood Wok Feast] Nasi Goreng Seafood Jumbo + Dimsum", 52000, "ON", None)
    ]),
    ("[Shopee Hemat] Nasi Capcay Ayam Goreng Mentega", "Makanan Utama", 29000, 35000, "assets/img/katsu.jpg", [
        ("shopeefood-1", "[Shopee Hemat] Nasi Capcay Ayam Goreng Mentega", 35000, "ON", None)
    ]),
    ("Kwetiau Goreng Daging Sapi Wok Hei", "Makanan Utama", 32000, 38000, "assets/img/mie-goreng.jpg", [
        ("gofood-1", "Kwetiau Goreng Daging Sapi Wok Hei", 38000, "ON", None),
        ("grabfood-1", "Kwetiau Goreng Daging Sapi Wok Hei", 38000, "ON", None)
    ]),
    ("Sapo Tahu Seafood Jamur Hioko", "Makanan Utama", 34000, 42000, "assets/img/katsu.jpg", [
        ("grabfood-1", "Sapo Tahu Seafood Jamur Hioko", 42000, "ON", None),
        ("shopeefood-1", "Sapo Tahu Seafood Jamur Hioko", 42000, "ON", None)
    ]),
    ("Mie Goreng Hokkien Seafood Spesial", "Makanan Utama", 30000, 36000, "assets/img/mie-goreng.jpg", [
        ("gofood-1", "Mie Goreng Hokkien Seafood Spesial", 36000, "ON", None),
        ("shopeefood-1", "Mie Goreng Hokkien Seafood Spesial", 36000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in chinese_partial:
    insert_item(3, name, cat, p_off, p_on, img, listings, "ON")

print("Seeded Outlet 3 (Northwest - Chinese Food) successfully.")


# ==============================================================================
# 4. SEED MODIFIER GROUPS PER OUTLET
# ==============================================================================
# Outlet 2 (Gwalk - Penyetan)
c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (2, 'Pilihan Sambal Khas Penyetan', 1, 'Pilih 1 sambal racikan khas');
""")
mg_penyetan_sambal = c.lastrowid
for opt, pr in [
    ("Sambal Korek Rawit Bawang (Level Pedas Nampol)", 0),
    ("Sambal Terasi Matang (Gurih Pedas Sedang)", 0),
    ("Sambal Bawang Segar (Aroma Bawang Gurih)", 0),
    ("Sambal Ijo Padang Jawa", 0),
    ("Sambal Tomat Manis (Tidak Terlalu Pedas)", 0)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_penyetan_sambal, opt, pr))

c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (2, 'Pilihan Lauk Tambahan Penyet', 0, 'Tambah lauk pendamping');
""")
mg_penyetan_lauk = c.lastrowid
for opt, pr in [
    ("Tambah Tahu Goreng", 3000),
    ("Tambah Tempe Goreng Crispy", 3000),
    ("Tambah Terong Goreng Crispy", 5000),
    ("Tambah Telur Dadar / Ceplok", 5000),
    ("Tambah Kol Goreng", 4000),
    ("Tambah Pete Goreng", 6000)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_penyetan_lauk, opt, pr))

# Outlet 1 (Sambikerep - Bakso)
c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (1, 'Pilihan Kuah & Racikan Bakso', 1, 'Pilih kuah favorit');
""")
mg_bakso_kuah = c.lastrowid
for opt, pr in [
    ("Kuah Kaldu Sapi Gurih Original", 0),
    ("Kuah Pedas Mercon Rawit", 2000),
    ("Kuah Taichan Gurih Segar", 2000)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_bakso_kuah, opt, pr))

c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (1, 'Pilihan Topping & Isian Bakso', 0, 'Topping ekstra');
""")
mg_bakso_top = c.lastrowid
for opt, pr in [
    ("Tambah Bakso Halus", 4000),
    ("Tambah Bakso Urat", 5000),
    ("Tambah Tahu Bakso", 4000),
    ("Tambah Pangsit Goreng Renyah", 3000),
    ("Tambah Siomay Kukus", 4000)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_bakso_top, opt, pr))

# Outlet 3 (Northwest - Chinese Food)
c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (3, 'Tingkat Kepedasan Saus Wok', 1, 'Pilih level pedas');
""")
mg_wok_spicy = c.lastrowid
for opt, pr in [
    ("Tidak Pedas (Original Oriental)", 0),
    ("Pedas Sedang (Mild Chili)", 0),
    ("Pedas Mantap (Extra Chili)", 0)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_wok_spicy, opt, pr))

c.execute("""
INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
VALUES (3, 'Pilihan Saus Oriental Khas Wok', 0, 'Pilihan saus wok');
""")
mg_wok_saus = c.lastrowid
for opt, pr in [
    ("Saus Asam Manis Nanas", 4000),
    ("Saus Mentega Harum", 4000),
    ("Saus Tiram Gurih", 4000),
    ("Saus Telur Asin", 6000)
]:
    c.execute("INSERT INTO modifier_options (modifier_group_id, name, price, status) VALUES (?, ?, ?, 'ON')", (mg_wok_saus, opt, pr))

# Connect modifiers to main dishes
penyetan_main_ids = [r[0] for r in c.execute("SELECT id FROM menu_items WHERE outlet_id = 2 AND category = 'Makanan Utama'")]
for mid in penyetan_main_ids:
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_penyetan_sambal))
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_penyetan_lauk))

bakso_main_ids = [r[0] for r in c.execute("SELECT id FROM menu_items WHERE outlet_id = 1 AND category = 'Makanan Utama'")]
for mid in bakso_main_ids:
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_bakso_kuah))
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_bakso_top))

chinese_main_ids = [r[0] for r in c.execute("SELECT id FROM menu_items WHERE outlet_id = 3 AND category = 'Makanan Utama'")]
for mid in chinese_main_ids:
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_wok_spicy))
    c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, mg_wok_saus))

conn.commit()
conn.close()
print("All 3 outlets reseeded successfully!")
