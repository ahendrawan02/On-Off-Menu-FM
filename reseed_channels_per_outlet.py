import sqlite3

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Update platforms table with consistent display names
platforms = [
    ("gofood-1", "GoFood 1", "#E2211C", 1),
    ("gofood-2", "GoFood 2", "#E2211C", 1),
    ("grabfood-1", "GrabFood 1", "#00B14F", 1),
    ("grabfood-2", "GrabFood 2", "#00B14F", 1),
    ("shopeefood-1", "ShopeeFood 1", "#EAB308", 1),
    ("shopeefood-2", "ShopeeFood 2", "#EAB308", 1),
    ("shopeefood-3", "ShopeeFood 3", "#EAB308", 1),
    ("shopeefood-4", "ShopeeFood 4", "#EAB308", 1)
]

for p_code, p_name, p_color, is_conn in platforms:
    c.execute("""
        INSERT OR REPLACE INTO platforms (code, name, color, is_connected)
        VALUES (?, ?, ?, ?)
    """, (p_code, p_name, p_color, is_conn))

print("Updated platforms table.")

# 2. Clear old data for all outlets
c.execute("DELETE FROM modifier_option_platform_listings;")
c.execute("DELETE FROM modifier_options;")
c.execute("DELETE FROM menu_modifier_relations;")
c.execute("DELETE FROM modifier_groups;")
c.execute("DELETE FROM menu_platform_listings;")
c.execute("DELETE FROM menu_items;")

print("Cleared existing menu and modifier tables.")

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

def insert_mod_group(outlet_id, name, is_mandatory, description, options_list, target_category='Makanan Utama'):
    c.execute("""
        INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description)
        VALUES (?, ?, ?, ?)
    """, (outlet_id, name, is_mandatory, description))
    group_id = c.lastrowid

    for opt_name, base_price, default_status, platform_listings in options_list:
        c.execute("""
            INSERT INTO modifier_options (modifier_group_id, name, price, status)
            VALUES (?, ?, ?, ?)
        """, (group_id, opt_name, base_price, default_status))
        opt_id = c.lastrowid

        for plat, custom_n, plat_price, plat_status in platform_listings:
            c.execute("""
                INSERT INTO modifier_option_platform_listings (modifier_option_id, platform, custom_name, price, status, desired_status)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (opt_id, plat, custom_n, plat_price, plat_status, plat_status))

    # Connect to menu items of target category
    menu_ids = [r[0] for r in c.execute("SELECT id FROM menu_items WHERE outlet_id = ? AND category = ?", (outlet_id, target_category))]
    for mid in menu_ids:
        c.execute("INSERT OR IGNORE INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, group_id))

    return group_id


# ==============================================================================
# OUTLET 2: GWALK CITRALAND (PENYETAN UWENAK)
# Channels: Shopee 3 (shopeefood-1, shopeefood-2, shopeefood-3) dan Grab 1 (grabfood-1)
# ==============================================================================
gwalk_channels = ["grabfood-1", "shopeefood-1", "shopeefood-2", "shopeefood-3"]

# A. Menu Identik di Seluruh 4 Saluran (Kelompok Sistem Multisaluran)
gwalk_identical = [
    ("Es Teh Manis Segar", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Es Jeruk Murni Peras", "Minuman", 6000, 8000, "assets/img/es-teh.jpg"),
    ("Nasi Putih Pulen Wangi", "Makanan Tambahan", 4000, 5000, "assets/img/nasi.jpg"),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Kerupuk Kaleng Putih", "Makanan Tambahan", 2000, 3000, "assets/img/nasi.jpg"),
    ("Sambal Bawang Ekstra Cup", "Lauk & Sayur", 3000, 4000, "assets/img/katsu.jpg"),
    ("Tahu Goreng Gurih (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg"),
    ("Tempe Goreng Crispy (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg")
]

for name, cat, p_off, p_on, img in gwalk_identical:
    listings = [(ch, name, p_on, "ON", None) for ch in gwalk_channels]
    insert_item(2, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling di Seluruh 4 Saluran (Kelompok Manual)
gwalk_jomplang = [
    {
        "group_name": "Ayam Penyet Sambal Korek",
        "category": "Makanan Utama",
        "price_off": 21000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Paket Ayam Goreng Penyet Sambal Korek", "grabfood-1", 26000, "ON"),
            ("Ayam Penyet Sambal Korek Jumbo", "shopeefood-1", 25000, "ON"),
            ("Paket Hemat Ayam Penyet Korek Cobek", "shopeefood-2", 25000, "ON"),
            ("Ayam Penyet Sambal Korek Mantap", "shopeefood-3", 25000, "ON")
        ]
    },
    {
        "group_name": "Bebek Goreng Kremes",
        "category": "Makanan Utama",
        "price_off": 30000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Bebek Kremes Spesial Sambal Bawang", "grabfood-1", 38000, "ON"),
            ("Bebek Goreng Krispi Kremesan", "shopeefood-1", 38000, "ON"),
            ("Bebek Goreng Kremes Paha/Dada", "shopeefood-2", 38000, "ON"),
            ("Bebek Goreng Gurih Renyah Mantap", "shopeefood-3", 38000, "ON")
        ]
    },
    {
        "group_name": "Lele Penyet Lamongan",
        "category": "Makanan Utama",
        "price_off": 16000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Paket Lele Goreng Crispy Penyet", "grabfood-1", 20000, "ON"),
            ("Lele Penyet Sambal Lamongan (Isi 2)", "shopeefood-1", 20000, "ON"),
            ("Lele Goreng Penyet Kremes Mantul", "shopeefood-2", 20000, "ON"),
            ("Lele Terbang Penyet Pedas Nampol", "shopeefood-3", 20000, "ON")
        ]
    },
    {
        "group_name": "Ayam Bakar Madu",
        "category": "Makanan Utama",
        "price_off": 22000,
        "image": "assets/img/ayam-goreng.jpg",
        "variants": [
            ("Ayam Panggang Madu Pedas Spesial", "grabfood-1", 28000, "ON"),
            ("Ayam Bakar Madu Manis Gurih", "shopeefood-1", 27000, "ON"),
            ("Ayam Bakar Madu Legit Smokey", "shopeefood-2", 27000, "ON"),
            ("Ayam Bakar Bumbu Madu Manis", "shopeefood-3", 27000, "ON")
        ]
    }
]

for grp in gwalk_jomplang:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(2, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang Ada di Sebagian Saluran & Tidak Ada di Saluran Lain (Ada dan Tidak Ada)
gwalk_partial = [
    # Ada di Shopee 1, 2, 3 tapi TIDAK ADA di Grab 1
    ("Telur Dadar Crispy Penyet Sambal Bawang", "Makanan Utama", 12000, 15000, "assets/img/nasgor.jpg", [
        ("shopeefood-1", "Telur Dadar Crispy Sambal Bawang", 15000, "ON", None),
        ("shopeefood-2", "Telur Dadar Penyet Pedas Mantap", 15000, "ON", None),
        ("shopeefood-3", "Telur Dadar Crispy Gobal Gabul", 15000, "ON", None)
    ]),

    # Ada di Grab 1 & Shopee 1 tapi TIDAK ADA di Shopee 2 & 3
    ("Cah Kangkung Belacan Terasi Hotplate", "Lauk & Sayur", 14000, 18000, "assets/img/katsu.jpg", [
        ("grabfood-1", "Cah Kangkung Belacan Terasi Hotplate", 18000, "ON", None),
        ("shopeefood-1", "Cah Kangkung Belacan Terasi", 18000, "ON", None)
    ]),

    # Ada di Shopee 2 & Shopee 3 tapi TIDAK ADA di Grab 1 & Shopee 1
    ("Sayur Asem Segar Khas Jawa Timur", "Lauk & Sayur", 9000, 12000, "assets/img/katsu.jpg", [
        ("shopeefood-2", "Sayur Asem Segar Khas Jawa Timur", 12000, "ON", None),
        ("shopeefood-3", "Sayur Asem Bumbu Kuning Segar", 12000, "ON", None)
    ]),

    # Ada di Grab 1 & Shopee 3 tapi TIDAK ADA di Shopee 1 & 2
    ("Empal Sapi Penyet Gurih Empuk", "Makanan Utama", 26000, 32000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "Empal Sapi Penyet Gurih Empuk", 32000, "ON", None),
        ("shopeefood-3", "Empal Sapi Penyet Gurih", 32000, "ON", None)
    ]),

    # Ada di Shopee 1 & Shopee 3
    ("Terong Goreng Penyet Sambal Bawang", "Lauk & Sayur", 9000, 11000, "assets/img/katsu.jpg", [
        ("shopeefood-1", "Terong Goreng Penyet Sambal Bawang", 11000, "ON", None),
        ("shopeefood-3", "Terong Goreng Penyet Cobek", 11000, "ON", None)
    ]),

    # Eksklusif hanya di Grab 1
    ("[Grab Hemat Juara] Paket Lele Penyet + Nasi Uduk Gurih", "Makanan Utama", 18000, 22000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "[Grab Hemat Juara] Paket Lele Penyet + Nasi Uduk Gurih", 22000, "ON", None)
    ]),
    ("GrabFood Jumbo Feast: Bebek Penyet Double Porsi + 2 Teh", "Makanan Utama", 56000, 68000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "GrabFood Jumbo Feast: Bebek Penyet Double Porsi + 2 Teh", 68000, "ON", None)
    ]),

    # Eksklusif hanya di Shopee 1
    ("[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", "Makanan Utama", 11000, 14000, "assets/img/nasgor.jpg", [
        ("shopeefood-1", "[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", 14000, "ON", None)
    ]),

    # Eksklusif hanya di Shopee 2
    ("ShopeeFood Flash Sale: Ampela Ati Penyet Krispi", "Makanan Utama", 13000, 16000, "assets/img/ayam-goreng.jpg", [
        ("shopeefood-2", "ShopeeFood Flash Sale: Ampela Ati Penyet Krispi", 16000, "ON", None)
    ]),

    # Eksklusif hanya di Shopee 3
    ("[Shopee Promo Jumbo] Bebek Sinjay Bumbu Hitam Penyet", "Makanan Utama", 32000, 39000, "assets/img/ayam-goreng.jpg", [
        ("shopeefood-3", "[Shopee Promo Jumbo] Bebek Sinjay Bumbu Hitam Penyet", 39000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in gwalk_partial:
    insert_item(2, name, cat, p_off, p_on, img, listings, "ON")

# Modifiers Gwalk (Grab 1, Shopee 1, Shopee 2, Shopee 3)
insert_mod_group(2, "Pilihan Sambal Khas Penyetan", 1, "Pilih 1 sambal racikan khas cobek", [
    ("Sambal Korek Rawit Bawang (Level Pedas Nampol)", 0, "ON", [
        ("grabfood-1", "Sambal Korek Super Pedas", 0, "ON"),
        ("shopeefood-1", "Sambal Korek Rawit Bawang", 0, "ON"),
        ("shopeefood-2", "Sambal Korek Rawit Bawang", 0, "ON"),
        ("shopeefood-3", "Sambal Korek Jumbo Pedas", 0, "ON")
    ]),
    ("Sambal Terasi Matang (Gurih Pedas Sedang)", 0, "ON", [
        ("grabfood-1", "Sambal Terasi Gurih Sedang", 0, "ON"),
        ("shopeefood-1", "Sambal Terasi Matang", 0, "ON"),
        ("shopeefood-2", "Sambal Terasi Matang", 0, "ON"),
        ("shopeefood-3", "Sambal Terasi Matang", 0, "ON")
    ]),
    ("Sambal Bawang Segar (Aroma Bawang Gurih)", 0, "ON", [
        ("grabfood-1", "Sambal Bawang Gurih", 0, "ON"),
        ("shopeefood-1", "Sambal Bawang Segar", 0, "ON"),
        ("shopeefood-2", "Sambal Bawang Segar", 0, "ON"),
        ("shopeefood-3", "Sambal Bawang Ekstra", 0, "ON")
    ]),
    ("Sambal Ijo Khas Lamongan", 0, "ON", [
        ("grabfood-1", "Sambal Ijo Lamongan Segar", 0, "ON"),
        ("shopeefood-1", "Sambal Ijo Khas Lamongan", 0, "ON")
    ]),
    ("Sambal Tomat Segar Manis", 0, "ON", [
        ("shopeefood-2", "Sambal Tomat Manis Segar", 0, "ON"),
        ("shopeefood-3", "Sambal Tomat Tidak Pedas", 0, "ON")
    ]),
    ("[Spesial GrabFood] Sambal Bawang Cumi Asin", 4000, "ON", [
        ("grabfood-1", "Sambal Bawang Cumi Asin Gurih", 4000, "ON")
    ]),
    ("[Promo Shopee] Sambal Matah Pedas Segar", 2000, "ON", [
        ("shopeefood-1", "Sambal Matah Segar Khas Bali", 2000, "ON"),
        ("shopeefood-2", "Sambal Matah Segar", 2000, "ON")
    ])
])

insert_mod_group(2, "Pilihan Lauk Tambahan Penyet", 0, "Tambah lauk pendamping lauk cobek", [
    ("Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON", [
        ("grabfood-1", "Tambah Tahu Goreng (2 Pcs)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-2", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-3", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON", [
        ("grabfood-1", "Tambah Tempe Crispy (2 Pcs)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-2", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-3", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Terong Goreng Penyet", 5000, "ON", [
        ("grabfood-1", "Tambah Terong Goreng Cobek", 5000, "ON"),
        ("shopeefood-1", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-2", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-3", "Tambah Terong Goreng Penyet", 5000, "ON")
    ]),
    ("Tambah Telur Dadar / Ceplok", 5000, "ON", [
        ("grabfood-1", "Tambah Telur Dadar/Mata Sapi", 5000, "ON"),
        ("shopeefood-1", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-2", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-3", "Tambah Telur Dadar / Ceplok", 5000, "ON")
    ]),
    ("[Promo Grab] Add-on Kulit Ayam Crispy", 7000, "ON", [
        ("grabfood-1", "Add-on Kulit Ayam Crispy Renyah", 7000, "ON")
    ]),
    ("[Shopee Murah] Extra Kerupuk Kaleng (2 Bks)", 4000, "ON", [
        ("shopeefood-1", "Extra Kerupuk Kaleng Putih (2 Bks)", 4000, "ON"),
        ("shopeefood-2", "Extra Kerupuk Kaleng (2 Bks)", 4000, "ON")
    ])
])

insert_mod_group(2, "Tingkat Kepedasan Sambal", 1, "Pilih level cabe rawit", [
    ("Level 0: Pisah Sambal (Tidak Pedas)", 0, "ON", [
        ("grabfood-1", "Level 0: Sambal Dipisah", 0, "ON"),
        ("shopeefood-1", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-2", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-3", "Level 0: Pisah Sambal", 0, "ON")
    ]),
    ("Level 1: Pedas Sedang (3 Cabe Rawit)", 0, "ON", [
        ("grabfood-1", "Level 1: Sedang (3 Cabe)", 0, "ON"),
        ("shopeefood-1", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-2", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-3", "Level 1: Pedas Sedang", 0, "ON")
    ]),
    ("Level 2: Pedas Nampol (7 Cabe Rawit)", 0, "ON", [
        ("grabfood-1", "Level 2: Nampol (7 Cabe)", 0, "ON"),
        ("shopeefood-1", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-2", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-3", "Level 2: Pedas Nampol", 0, "ON")
    ]),
    ("Level 3: Pedas Mampus Mercon (15 Cabe)", 2000, "ON", [
        ("grabfood-1", "Level 3: Ekstra Mercon (15 Cabe)", 2000, "ON"),
        ("shopeefood-1", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-2", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-3", "Level 3: Pedas Mampus Mercon", 2000, "ON")
    ])
])

insert_mod_group(2, "[GrabFood Promo] Pilihan Karbohidrat Hemat", 0, "Promo hemat karbohidrat GrabFood", [
    ("Upgrade ke Nasi Uduk Gurih Wangi", 3000, "ON", [
        ("grabfood-1", "Upgrade ke Nasi Uduk Gurih", 3000, "ON")
    ]),
    ("Tambah 1 Porsi Nasi Putih Pulen", 5000, "ON", [
        ("grabfood-1", "Tambah 1 Porsi Nasi Putih", 5000, "ON")
    ])
])

insert_mod_group(2, "[Shopee Murah Lebay] Pilihan Add-On Hemat", 0, "Add-on kampanye ShopeeFood", [
    ("Ekstra Sambal Bawang Cup Jumbo", 3000, "ON", [
        ("shopeefood-1", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON"),
        ("shopeefood-2", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON"),
        ("shopeefood-3", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON")
    ]),
    ("Ekstra Tahu Tempe Mini Box", 5000, "ON", [
        ("shopeefood-1", "Ekstra Tahu Tempe Mini Box", 5000, "ON"),
        ("shopeefood-2", "Ekstra Tahu Tempe Mini Box", 5000, "ON")
    ])
])

print("Seeded Outlet 2 (Gwalk - Shopee 3, Grab 1) successfully.")


# ==============================================================================
# OUTLET 1: SAMBIKEREP (PENYETAN UWENAK)
# Channels: Go 2 (gofood-1, gofood-2) dan Shopee 4 (shopeefood-1, shopeefood-2, shopeefood-3, shopeefood-4)
# ==============================================================================
c.execute("""
    UPDATE outlets 
    SET resto_name = 'Waroenk Penyetan Uwenak', 
        outlet_name = 'Penyetan Uwenak - Sambikerep', 
        theme = 'Penyetan' 
    WHERE id = 1
""")
c.execute("""
    UPDATE outlets 
    SET resto_name = 'Waroenk Penyetan Uwenak', 
        outlet_name = 'Penyetan Uwenak - Gwalk Citraland', 
        theme = 'Penyetan' 
    WHERE id = 2
""")
c.execute("""
    UPDATE outlets 
    SET resto_name = 'Depot Oriental Golden Wok', 
        outlet_name = 'Golden Wok Chinese Food - Northwest Pakuwon', 
        theme = 'Chinese Food' 
    WHERE id = 3
""")

sambikerep_channels = ["gofood-1", "gofood-2", "shopeefood-1", "shopeefood-2", "shopeefood-3", "shopeefood-4"]

# A. Menu Identik di Seluruh 6 Saluran (Kelompok Sistem Multisaluran)
sambikerep_identical = [
    ("Es Teh Manis Segar", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Es Jeruk Murni Peras", "Minuman", 6000, 8000, "assets/img/es-teh.jpg"),
    ("Nasi Putih Pulen Wangi", "Makanan Tambahan", 4000, 5000, "assets/img/nasi.jpg"),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/es-teh.jpg"),
    ("Kerupuk Kaleng Putih", "Makanan Tambahan", 2000, 3000, "assets/img/nasi.jpg"),
    ("Sambal Bawang Ekstra Cup", "Lauk & Sayur", 3000, 4000, "assets/img/katsu.jpg"),
    ("Tahu Goreng Gurih (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg"),
    ("Tempe Goreng Crispy (Isi 2)", "Lauk & Sayur", 5000, 6000, "assets/img/katsu.jpg")
]

for name, cat, p_off, p_on, img in sambikerep_identical:
    listings = [(ch, name, p_on, "ON", None) for ch in sambikerep_channels]
    insert_item(1, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling di Seluruh 6 Saluran (Kelompok Manual / Varian Nama OFD)
sambikerep_jomplang = [
    {
        "group_name": "Ayam Penyet Sambal Korek",
        "category": "Makanan Utama",
        "price_off": 21000,
        "image": "assets/img/katsu.jpg",
        "variants": [
            ("Ayam Goreng Penyet Sambal Korek Gurih", "gofood-1", 26000, "ON"),
            ("Paket Ayam Penyet Sambal Korek + Lalapan", "gofood-2", 26000, "ON"),
            ("Ayam Penyet Sambal Korek Jumbo", "shopeefood-1", 25000, "ON"),
            ("Paket Hemat Ayam Penyet Korek Cobek", "shopeefood-2", 25000, "ON"),
            ("Ayam Penyet Sambal Korek Mantap", "shopeefood-3", 25000, "ON"),
            ("Ayam Penyet Sambal Bawang Pedas Korek", "shopeefood-4", 25000, "ON")
        ]
    },
    {
        "group_name": "Bebek Goreng Kremes",
        "category": "Makanan Utama",
        "price_off": 30000,
        "image": "assets/img/katsu.jpg",
        "variants": [
            ("Bebek Goreng Kremes Sambal Bawang Pedas", "gofood-1", 38000, "ON"),
            ("Paket Bebek Kremes Spesial Cobek", "gofood-2", 38000, "ON"),
            ("Bebek Goreng Krispi Kremesan", "shopeefood-1", 37000, "ON"),
            ("Bebek Goreng Kremes Paha/Dada", "shopeefood-2", 37000, "ON"),
            ("Bebek Goreng Gurih Renyah Mantap", "shopeefood-3", 37000, "ON"),
            ("Bebek Kremes Sambal Bawang Gurih", "shopeefood-4", 37000, "ON")
        ]
    },
    {
        "group_name": "Lele Penyet Lamongan",
        "category": "Makanan Utama",
        "price_off": 16000,
        "image": "assets/img/katsu.jpg",
        "variants": [
            ("Lele Penyet Sambal Terasi Lamongan Gurih", "gofood-1", 21000, "ON"),
            ("Paket Lele Goreng Crispy Penyet Cobek", "gofood-2", 21000, "ON"),
            ("Lele Penyet Sambal Lamongan (Isi 2)", "shopeefood-1", 20000, "ON"),
            ("Lele Goreng Penyet Kremes Mantul", "shopeefood-2", 20000, "ON"),
            ("Lele Terbang Penyet Pedas Nampol", "shopeefood-3", 20000, "ON"),
            ("Lele Goreng Penyet Sambal Bawang", "shopeefood-4", 20000, "ON")
        ]
    },
    {
        "group_name": "Ayam Bakar Madu",
        "category": "Makanan Utama",
        "price_off": 22000,
        "image": "assets/img/katsu.jpg",
        "variants": [
            ("Ayam Bakar Madu Sambal Penyet Gurih", "gofood-1", 28000, "ON"),
            ("Paket Ayam Panggang Madu Legit Spesial", "gofood-2", 28000, "ON"),
            ("Ayam Bakar Madu Manis Gurih", "shopeefood-1", 27000, "ON"),
            ("Ayam Bakar Madu Legit Smokey", "shopeefood-2", 27000, "ON"),
            ("Ayam Bakar Bumbu Madu Manis", "shopeefood-3", 27000, "ON"),
            ("Ayam Panggang Madu Pedas Manis", "shopeefood-4", 27000, "ON")
        ]
    }
]

for grp in sambikerep_jomplang:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(1, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang Ada di Sebagian Saluran & Tidak Ada di Saluran Lain
sambikerep_partial = [
    # Ada di GoFood 1, 2 dan Shopee 1, 2 (TIDAK ADA di Shopee 3, 4)
    ("Empal Sapi Penyet Gurih Empuk", "Makanan Utama", 26000, 32000, "assets/img/katsu.jpg", [
        ("gofood-1", "Empal Sapi Penyet Gurih Empuk", 32000, "ON", None),
        ("gofood-2", "Empal Sapi Penyet Sambal Bawang", 32000, "ON", None),
        ("shopeefood-1", "Empal Penyet Sapi Asli Empuk", 31000, "ON", None),
        ("shopeefood-2", "Empal Sapi Goreng Penyet", 31000, "ON", None)
    ]),

    # Ada di GoFood 1, Shopee 1, Shopee 3 (TIDAK ADA di Go 2, Shopee 2, 4)
    ("Telur Dadar Crispy Penyet Sambal Bawang", "Makanan Utama", 12000, 15000, "assets/img/mie-goreng.jpg", [
        ("gofood-1", "Telur Dadar Crispy Penyet Sambal Bawang", 15000, "ON", None),
        ("shopeefood-1", "Telur Dadar Crispy Penyet Cobek", 14000, "ON", None),
        ("shopeefood-3", "Telur Dadar Crispy Sambal Bawang", 14000, "ON", None)
    ]),

    # Ada di Shopee 1, 2, 3, 4 (TIDAK ADA di GoFood sama sekali)
    ("Sayur Asem Segar Khas Jawa Timur", "Lauk & Sayur", 9000, 12000, "assets/img/katsu.jpg", [
        ("shopeefood-1", "Sayur Asem Segar Khas Jawa Timur", 12000, "ON", None),
        ("shopeefood-2", "Sayur Asem Segar Surabaya", 12000, "ON", None),
        ("shopeefood-3", "Sayur Asem Kuah Segar", 12000, "ON", None),
        ("shopeefood-4", "Sayur Asem Khas Jatim", 12000, "ON", None)
    ]),

    # Ada di GoFood 1, GoFood 2 saja (TIDAK ADA di Shopee sama sekali)
    ("Terong Goreng Penyet Sambal Bawang", "Lauk & Sayur", 9000, 11000, "assets/img/katsu.jpg", [
        ("gofood-1", "Terong Goreng Penyet Sambal Bawang", 11000, "ON", None),
        ("gofood-2", "Terong Goreng Cobek Sambal Bawang", 11000, "ON", None)
    ]),

    # Ada di GoFood 2, Shopee 2, Shopee 4
    ("Cah Kangkung Belacan Terasi Hotplate", "Lauk & Sayur", 14000, 18000, "assets/img/katsu.jpg", [
        ("gofood-2", "Cah Kangkung Belacan Terasi Hotplate", 18000, "ON", None),
        ("shopeefood-2", "Cah Kangkung Belacan Spesial", 17000, "ON", None),
        ("shopeefood-4", "Kangkung Belacan Sambal Terasi", 17000, "ON", None)
    ]),

    # Ada di Shopee 3 & 4 saja
    ("Es Sinom Khas Surabaya Segar", "Minuman", 6000, 8000, "assets/img/es-teh.jpg", [
        ("shopeefood-3", "Es Sinom Khas Surabaya Segar", 8000, "ON", None),
        ("shopeefood-4", "Es Sinom Segar Tradisional", 8000, "ON", None)
    ]),

    # Eksklusif GoFood 1
    ("[Promo GoFood] Paket Kenyang Ayam Penyet + Es Teh", "Makanan Utama", 25000, 31000, "assets/img/katsu.jpg", [
        ("gofood-1", "[Promo GoFood] Paket Kenyang Ayam Penyet + Es Teh", 31000, "ON", None)
    ]),

    # Eksklusif GoFood 2
    ("[GoFood Spesial Combo] Bebek Penyet Mercon Pedas", "Makanan Utama", 32000, 39000, "assets/img/katsu.jpg", [
        ("gofood-2", "[GoFood Spesial Combo] Bebek Penyet Mercon Pedas", 39000, "ON", None)
    ]),

    # Eksklusif Shopee 1
    ("[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", "Makanan Utama", 11000, 14000, "assets/img/mie-goreng.jpg", [
        ("shopeefood-1", "[Shopee Murah Lebay] Nasi Telur Penyet Hemat Pelajar", 14000, "ON", None)
    ]),

    # Eksklusif Shopee 2
    ("[Shopee Diskon Kilat] Tahu Tempe Penyet Krispi Box", "Makanan Tambahan", 8000, 10000, "assets/img/katsu.jpg", [
        ("shopeefood-2", "[Shopee Diskon Kilat] Tahu Tempe Penyet Krispi Box", 10000, "ON", None)
    ]),

    # Eksklusif Shopee 3
    ("[Shopee Combo Hemat] Kulit Ayam Krispi Sambal Bawang", "Makanan Tambahan", 10000, 13000, "assets/img/katsu.jpg", [
        ("shopeefood-3", "[Shopee Combo Hemat] Kulit Ayam Krispi Sambal Bawang", 13000, "ON", None)
    ]),

    # Eksklusif Shopee 4
    ("[Shopee Super Deals] Paket Hemat Ayam Geprek Sambal Bawang", "Makanan Utama", 22000, 27000, "assets/img/katsu.jpg", [
        ("shopeefood-4", "[Shopee Super Deals] Paket Hemat Ayam Geprek Sambal Bawang", 27000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in sambikerep_partial:
    insert_item(1, name, cat, p_off, p_on, img, listings, "ON")

# Modifiers Sambikerep (Go 2, Shopee 4)
insert_mod_group(1, "Pilihan Sambal Penyet Khas Lamongan", 1, "Pilih sambal racikan cobek", [
    ("Sambal Bawang Korek Pedas Gurih", 0, "ON", [
        ("gofood-1", "Sambal Bawang Korek Gurih", 0, "ON"),
        ("gofood-2", "Sambal Bawang Korek Pedas", 0, "ON"),
        ("shopeefood-1", "Sambal Bawang Korek Pedas Gurih", 0, "ON"),
        ("shopeefood-2", "Sambal Bawang Korek Pedas Gurih", 0, "ON"),
        ("shopeefood-3", "Sambal Bawang Korek Pedas Gurih", 0, "ON"),
        ("shopeefood-4", "Sambal Bawang Korek Pedas Gurih", 0, "ON")
    ]),
    ("Sambal Terasi Segar Matang", 0, "ON", [
        ("gofood-1", "Sambal Terasi Matang Gurih", 0, "ON"),
        ("gofood-2", "Sambal Terasi Khas Lamongan", 0, "ON"),
        ("shopeefood-1", "Sambal Terasi Segar Matang", 0, "ON"),
        ("shopeefood-2", "Sambal Terasi Segar Matang", 0, "ON"),
        ("shopeefood-3", "Sambal Terasi Segar Matang", 0, "ON"),
        ("shopeefood-4", "Sambal Terasi Segar Matang", 0, "ON")
    ]),
    ("Sambal Tomat Manis Segar", 0, "ON", [
        ("shopeefood-1", "Sambal Tomat Manis Segar", 0, "ON"),
        ("shopeefood-2", "Sambal Tomat Tidak Pedas", 0, "ON"),
        ("shopeefood-3", "Sambal Tomat Segar Manis", 0, "ON"),
        ("shopeefood-4", "Sambal Tomat Segar Manis", 0, "ON")
    ]),
    ("Sambal Ijo Khas Lamongan", 0, "ON", [
        ("gofood-1", "Sambal Ijo Khas Lamongan Gurih", 0, "ON"),
        ("gofood-2", "Sambal Ijo Lamongan", 0, "ON")
    ]),
    ("[Spesial GoFood] Sambal Bawang Cumi Asin", 4000, "ON", [
        ("gofood-1", "Sambal Bawang Cumi Asin Gurih", 4000, "ON"),
        ("gofood-2", "Sambal Bawang Cumi Asin Spesial", 4000, "ON")
    ]),
    ("[Promo Shopee] Sambal Matah Pedas Segar", 2000, "ON", [
        ("shopeefood-1", "Sambal Matah Segar Khas Bali", 2000, "ON"),
        ("shopeefood-2", "Sambal Matah Segar Pedas", 2000, "ON")
    ])
])

insert_mod_group(1, "Pilihan Lauk Tambahan Penyet", 0, "Tambah lauk pendamping lauk cobek", [
    ("Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON", [
        ("gofood-1", "Tambah Tahu Goreng (2 Pcs)", 3000, "ON"),
        ("gofood-2", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-2", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-3", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("shopeefood-4", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON", [
        ("gofood-1", "Tambah Tempe Crispy (2 Pcs)", 3000, "ON"),
        ("gofood-2", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-2", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-3", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("shopeefood-4", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Terong Goreng Penyet", 5000, "ON", [
        ("gofood-1", "Tambah Terong Goreng Cobek", 5000, "ON"),
        ("gofood-2", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-1", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-2", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-3", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("shopeefood-4", "Tambah Terong Goreng Penyet", 5000, "ON")
    ]),
    ("Tambah Telur Dadar / Ceplok", 5000, "ON", [
        ("gofood-1", "Tambah Telur Dadar/Mata Sapi", 5000, "ON"),
        ("gofood-2", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-1", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-2", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-3", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("shopeefood-4", "Tambah Telur Dadar / Ceplok", 5000, "ON")
    ]),
    ("[Promo GoFood] Add-on Kulit Ayam Crispy", 7000, "ON", [
        ("gofood-1", "Add-on Kulit Ayam Crispy Renyah", 7000, "ON"),
        ("gofood-2", "Kulit Ayam Crispy Renyah Gurih", 7000, "ON")
    ]),
    ("[Shopee Murah] Extra Kerupuk Kaleng (2 Bks)", 4000, "ON", [
        ("shopeefood-1", "Extra Kerupuk Kaleng Putih (2 Bks)", 4000, "ON"),
        ("shopeefood-2", "Extra Kerupuk Kaleng (2 Bks)", 4000, "ON"),
        ("shopeefood-3", "Extra Kerupuk Kaleng (2 Bks)", 4000, "ON")
    ])
])

insert_mod_group(1, "Tingkat Kepedasan Sambal", 1, "Pilih level cabe rawit", [
    ("Level 0: Pisah Sambal (Tidak Pedas)", 0, "ON", [
        ("gofood-1", "Level 0: Sambal Dipisah", 0, "ON"),
        ("gofood-2", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-1", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-2", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-3", "Level 0: Pisah Sambal", 0, "ON"),
        ("shopeefood-4", "Level 0: Pisah Sambal", 0, "ON")
    ]),
    ("Level 1: Pedas Sedang (3 Cabe Rawit)", 0, "ON", [
        ("gofood-1", "Level 1: Sedang (3 Cabe)", 0, "ON"),
        ("gofood-2", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-1", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-2", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-3", "Level 1: Pedas Sedang", 0, "ON"),
        ("shopeefood-4", "Level 1: Pedas Sedang", 0, "ON")
    ]),
    ("Level 2: Pedas Nampol (7 Cabe Rawit)", 0, "ON", [
        ("gofood-1", "Level 2: Nampol (7 Cabe)", 0, "ON"),
        ("gofood-2", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-1", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-2", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-3", "Level 2: Pedas Nampol", 0, "ON"),
        ("shopeefood-4", "Level 2: Pedas Nampol", 0, "ON")
    ]),
    ("Level 3: Pedas Mampus Mercon (15 Cabe)", 2000, "ON", [
        ("gofood-1", "Level 3: Ekstra Mercon (15 Cabe)", 2000, "ON"),
        ("gofood-2", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-1", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-2", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-3", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("shopeefood-4", "Level 3: Pedas Mampus Mercon", 2000, "ON")
    ])
])

insert_mod_group(1, "[GoFood Promo] Pilihan Karbohidrat Hemat", 0, "Promo hemat karbohidrat GoFood", [
    ("Upgrade ke Nasi Uduk Gurih Wangi", 3000, "ON", [
        ("gofood-1", "Upgrade ke Nasi Uduk Gurih", 3000, "ON"),
        ("gofood-2", "Upgrade ke Nasi Uduk Gurih Wangi", 3000, "ON")
    ]),
    ("Tambah 1 Porsi Nasi Putih Pulen", 5000, "ON", [
        ("gofood-1", "Tambah 1 Porsi Nasi Putih", 5000, "ON"),
        ("gofood-2", "Tambah 1 Porsi Nasi Putih Pulen", 5000, "ON")
    ])
])

insert_mod_group(1, "[Shopee Murah Lebay] Pilihan Add-On Hemat", 0, "Add-on kampanye ShopeeFood", [
    ("Ekstra Sambal Bawang Cup Jumbo", 3000, "ON", [
        ("shopeefood-1", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON"),
        ("shopeefood-2", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON"),
        ("shopeefood-3", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON"),
        ("shopeefood-4", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON")
    ]),
    ("Ekstra Tahu Tempe Mini Box", 5000, "ON", [
        ("shopeefood-1", "Ekstra Tahu Tempe Mini Box", 5000, "ON"),
        ("shopeefood-2", "Ekstra Tahu Tempe Mini Box", 5000, "ON")
    ])
])

print("Seeded Outlet 1 (Sambikerep - Go 2, Shopee 4) successfully.")


# ==============================================================================
# OUTLET 3: NORTHWEST (DEPOT ORIENTAL GOLDEN WOK - CHINESE FOOD)
# Channels: Grab 2 (grabfood-1, grabfood-2), Go 1 (gofood-1), Shopee 3 (shopeefood-1, shopeefood-2, shopeefood-3)
# ==============================================================================
northwest_channels = ["grabfood-1", "grabfood-2", "gofood-1", "shopeefood-1", "shopeefood-2", "shopeefood-3"]

# A. Menu Identik di Seluruh 6 Saluran
northwest_identical = [
    ("Es Teh Manis Jasmine Dingin", "Minuman", 5000, 6000, "assets/img/es-teh.jpg"),
    ("Es Liang Teh Herbal Dingin", "Minuman", 7000, 9000, "assets/img/es-teh.jpg"),
    ("Nasi Putih Pulen Wangi Melati", "Makanan Tambahan", 5000, 6000, "assets/img/nasi.jpg"),
    ("Pangsit Goreng Mayonaise (3 Pcs)", "Makanan Tambahan", 10000, 12000, "assets/img/katsu.jpg"),
    ("Es Jeruk Murni Kasturi", "Minuman", 7000, 9000, "assets/img/es-teh.jpg")
]

for name, cat, p_off, p_on, img in northwest_identical:
    listings = [(ch, name, p_on, "ON", None) for ch in northwest_channels]
    insert_item(3, name, cat, p_off, p_on, img, listings, "ON")

# B. Menu Jomplang-Jampling di Seluruh 6 Saluran
northwest_jomplang = [
    {
        "group_name": "Nasi Goreng Yang Chow Oriental",
        "category": "Makanan Utama",
        "price_off": 25000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Nasgor Yang Chow Oriental Spesial Golden Wok", "grabfood-1", 32000, "ON"),
            ("Nasi Goreng Yang Chow Porsi Kenyang", "grabfood-2", 32000, "ON"),
            ("Yang Chow Fried Rice Special Wok", "gofood-1", 31000, "ON"),
            ("Nasi Goreng Yang Chow Oriental Wok Hei", "shopeefood-1", 30000, "ON"),
            ("Paket Nasi Goreng Yang Chow Khas Depot", "shopeefood-2", 30000, "ON"),
            ("Nasi Goreng Yang Chow Spesial Depot", "shopeefood-3", 30000, "ON")
        ]
    },
    {
        "group_name": "Fuyunghai Kepiting Tebal",
        "category": "Makanan Utama",
        "price_off": 28000,
        "image": "assets/img/nasgor.jpg",
        "variants": [
            ("Fuyunghai Kepiting Gurih Saus Merah", "grabfood-1", 36000, "ON"),
            ("Fuyunghai Kepiting Tebal Saus Tomat Nanas", "grabfood-2", 36000, "ON"),
            ("Crab Meat Egg Fuyunghai Special", "gofood-1", 35000, "ON"),
            ("Fuyunghai Kepiting Saus Asam Manis", "shopeefood-1", 34000, "ON"),
            ("Fuyunghai Telur Kepiting Jumbo", "shopeefood-2", 34000, "ON"),
            ("Fuyunghai Kepiting Khas Oriental", "shopeefood-3", 34000, "ON")
        ]
    }
]

for grp in northwest_jomplang:
    for var_name, plat, pr, st in grp["variants"]:
        listings = [(plat, var_name, pr, st, None)]
        insert_item(3, var_name, grp["category"], grp["price_off"], pr, grp["image"], listings, st)

# C. Menu yang Ada di Sebagian Saluran & Tidak Ada di Saluran Lain
northwest_partial = [
    # Ada di Grab 1, 2, Go 1, Shopee 1 (TIDAK ADA di Shopee 2, 3)
    ("Kwetiau Goreng Sapi Wok Hei", "Makanan Utama", 27000, 34000, "assets/img/mie-goreng.jpg", [
        ("grabfood-1", "Kwetiau Goreng Sapi Wok Hei", 34000, "ON", None),
        ("grabfood-2", "Kwetiau Sapi Goreng Wok Khas Depot", 34000, "ON", None),
        ("gofood-1", "Kwetiau Goreng Daging Sapi", 33000, "ON", None),
        ("shopeefood-1", "Kwetiau Goreng Sapi Oriental", 32000, "ON", None)
    ]),

    # Ada di Go 1, Shopee 1, 2, 3 (TIDAK ADA di Grab sama sekali)
    ("Capcay Seafood Kuah Kental Gurih", "Makanan Utama", 26000, 33000, "assets/img/katsu.jpg", [
        ("gofood-1", "Capcay Seafood Kuah Kental Gurih", 33000, "ON", None),
        ("shopeefood-1", "Capcay Seafood Kuah Oriental", 32000, "ON", None),
        ("shopeefood-2", "Capcay Kuah Seafood Komplit", 32000, "ON", None),
        ("shopeefood-3", "Capcay Seafood Khas Golden Wok", 32000, "ON", None)
    ]),

    # Ada di Grab 1, 2 saja (TIDAK ADA di GoFood & ShopeeFood)
    ("Sapo Tahu Seafood Jamur Hioko", "Makanan Utama", 28000, 35000, "assets/img/katsu.jpg", [
        ("grabfood-1", "Sapo Tahu Seafood Jamur Hioko", 35000, "ON", None),
        ("grabfood-2", "Sapo Tahu Seafood Claypot Khas Depot", 35000, "ON", None)
    ]),

    # Ada di Shopee 1, 2, 3 saja (TIDAK ADA di Grab & Go)
    ("Mie Goreng Hokkien Seafood Spesial", "Makanan Utama", 25000, 31000, "assets/img/mie-goreng.jpg", [
        ("shopeefood-1", "Mie Goreng Hokkien Seafood Spesial", 31000, "ON", None),
        ("shopeefood-2", "Mie Hokkien Seafood Gurih", 31000, "ON", None),
        ("shopeefood-3", "Mie Goreng Hokkien Khas Oriental", 31000, "ON", None)
    ]),

    # Ada di Grab 1, Go 1, Shopee 1
    ("Bistik Ayam Oriental Saus Mentega", "Makanan Utama", 26000, 32000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-1", "Bistik Ayam Oriental Saus Mentega", 32000, "ON", None),
        ("gofood-1", "Bistik Ayam Saus Mentega", 32000, "ON", None),
        ("shopeefood-1", "Bistik Ayam Oriental Mentega", 31000, "ON", None)
    ]),

    # Ada di Grab 2, Shopee 2, Shopee 3
    ("Ayam Kung Pao Kacang Mede Gurih", "Makanan Utama", 28000, 35000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-2", "Ayam Kung Pao Kacang Mede", 35000, "ON", None),
        ("shopeefood-2", "Ayam Kung Pao Mede Gurih", 34000, "ON", None),
        ("shopeefood-3", "Ayam Kungpao Oriental", 34000, "ON", None)
    ]),

    # Eksklusif Grab 1
    ("Nasi Goreng Seafood Jumbo + Dimsum", "Makanan Utama", 45000, 55000, "assets/img/nasgor.jpg", [
        ("grabfood-1", "Nasi Goreng Seafood Jumbo + Dimsum", 55000, "ON", None)
    ]),

    # Eksklusif Grab 2
    ("Koloke Ayam + Nasi Putih", "Makanan Utama", 24000, 29000, "assets/img/ayam-goreng.jpg", [
        ("grabfood-2", "Koloke Ayam + Nasi Putih", 29000, "ON", None)
    ]),

    # Eksklusif GoFood 1
    ("Paket Oriental 3 Menu Pilihan", "Makanan Utama", 75000, 89000, "assets/img/katsu.jpg", [
        ("gofood-1", "Paket Oriental 3 Menu Pilihan", 89000, "ON", None)
    ]),

    # Eksklusif Shopee 1
    ("Nasi Capcay Ayam Goreng Mentega", "Makanan Utama", 25000, 30000, "assets/img/katsu.jpg", [
        ("shopeefood-1", "Nasi Capcay Ayam Goreng Mentega", 30000, "ON", None)
    ]),

    # Eksklusif Shopee 2
    ("Dimsum Siomay Udang (4 Pcs)", "Makanan Tambahan", 16000, 20000, "assets/img/katsu.jpg", [
        ("shopeefood-2", "Dimsum Siomay Udang (4 Pcs)", 20000, "ON", None)
    ]),

    # Eksklusif Shopee 3
    ("Hakau Udang Kukus (3 Pcs)", "Makanan Tambahan", 18000, 22000, "assets/img/katsu.jpg", [
        ("shopeefood-3", "Hakau Udang Kukus (3 Pcs)", 22000, "ON", None)
    ])
]

for name, cat, p_off, p_on, img, listings in northwest_partial:
    insert_item(3, name, cat, p_off, p_on, img, listings, "ON")

# Modifiers Northwest (Grab 2, Go 1, Shopee 3)
insert_mod_group(3, "Tingkat Kepedasan Saus Wok", 1, "Pilih tingkat pedas oriental", [
    ("Tidak Pedas (Original Oriental)", 0, "ON", [
        ("grabfood-1", "Tidak Pedas (Original)", 0, "ON"),
        ("grabfood-2", "Tidak Pedas (Original)", 0, "ON"),
        ("gofood-1", "Tidak Pedas (Original Oriental)", 0, "ON"),
        ("shopeefood-1", "Tidak Pedas (Original Oriental)", 0, "ON"),
        ("shopeefood-2", "Tidak Pedas (Original Oriental)", 0, "ON"),
        ("shopeefood-3", "Tidak Pedas (Original Oriental)", 0, "ON")
    ]),
    ("Pedas Sedang (Mild Chili)", 0, "ON", [
        ("grabfood-1", "Pedas Sedang (Mild)", 0, "ON"),
        ("grabfood-2", "Pedas Sedang (Mild)", 0, "ON"),
        ("gofood-1", "Pedas Sedang (Mild Chili)", 0, "ON"),
        ("shopeefood-1", "Pedas Sedang (Mild Chili)", 0, "ON"),
        ("shopeefood-2", "Pedas Sedang (Mild Chili)", 0, "ON"),
        ("shopeefood-3", "Pedas Sedang (Mild Chili)", 0, "ON")
    ]),
    ("Pedas Mantap (Extra Chili Szechuan)", 0, "ON", [
        ("grabfood-1", "Pedas Mantap (Extra Szechuan)", 0, "ON"),
        ("grabfood-2", "Pedas Mantap (Extra Szechuan)", 0, "ON"),
        ("gofood-1", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON"),
        ("shopeefood-1", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON"),
        ("shopeefood-2", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON"),
        ("shopeefood-3", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON")
    ]),
    ("[Grab Spesial] Level Mala Szechuan Kebas", 3000, "ON", [
        ("grabfood-1", "Level Mala Szechuan Kebas Pedas", 3000, "ON"),
        ("grabfood-2", "Level Mala Szechuan Kebas Pedas", 3000, "ON")
    ])
])

insert_mod_group(3, "Pilihan Saus Oriental Khas Wok", 0, "Pilihan saus tambahan", [
    ("Saus Asam Manis Nanas Segar", 4000, "ON", [
        ("grabfood-1", "Saus Asam Manis Nanas", 4000, "ON"),
        ("grabfood-2", "Saus Asam Manis Nanas", 4000, "ON"),
        ("gofood-1", "Saus Asam Manis Nanas Segar", 4000, "ON"),
        ("shopeefood-1", "Saus Asam Manis Nanas Segar", 4000, "ON"),
        ("shopeefood-2", "Saus Asam Manis Nanas Segar", 4000, "ON"),
        ("shopeefood-3", "Saus Asam Manis Nanas Segar", 4000, "ON")
    ]),
    ("Saus Mentega Harum Bawang Bombai", 4000, "ON", [
        ("grabfood-1", "Saus Mentega Harum", 4000, "ON"),
        ("gofood-1", "Saus Mentega Harum Bawang Bombai", 4000, "ON"),
        ("shopeefood-1", "Saus Mentega Harum Bawang Bombai", 4000, "ON"),
        ("shopeefood-2", "Saus Mentega Harum Bawang Bombai", 4000, "ON")
    ]),
    ("Saus Tiram Jamur Gurih", 4000, "ON", [
        ("grabfood-1", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("grabfood-2", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("gofood-1", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("shopeefood-1", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("shopeefood-3", "Saus Tiram Jamur Gurih", 4000, "ON")
    ]),
    ("[GoFood Exclusive] Saus Blackpepper Lada Hitam", 5000, "ON", [
        ("gofood-1", "Saus Blackpepper Lada Hitam Pedas", 5000, "ON")
    ]),
    ("[Shopee Hemat] Tambahan Dimsum Pendamping", 10000, "ON", [
        ("shopeefood-1", "Siomay Ayam Udang Dimsum (2 Pcs)", 10000, "ON"),
        ("shopeefood-2", "Siomay Ayam Udang Dimsum (2 Pcs)", 10000, "ON"),
        ("shopeefood-3", "Siomay Ayam Udang Dimsum (2 Pcs)", 10000, "ON")
    ])
])

print("Seeded Outlet 3 (Northwest - Grab 2, Go 1, Shopee 3) successfully.")

conn.commit()
conn.close()
print("All channels and menus seeded accurately!")
