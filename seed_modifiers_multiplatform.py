import sqlite3

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Create modifier_option_platform_listings table if not exists
c.execute("""
CREATE TABLE IF NOT EXISTS modifier_option_platform_listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    modifier_option_id INTEGER NOT NULL,
    platform TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ON',
    desired_status TEXT,
    price INTEGER DEFAULT 0,
    custom_name TEXT,
    error_detail TEXT,
    last_sync_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (modifier_option_id) REFERENCES modifier_options(id) ON DELETE CASCADE
);
""")

# 2. Clear old modifiers
c.execute("DELETE FROM modifier_option_platform_listings;")
c.execute("DELETE FROM modifier_options;")
c.execute("DELETE FROM menu_modifier_relations;")
c.execute("DELETE FROM modifier_groups;")

print("Cleared existing modifier tables.")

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
# ==============================================================================

# Group 1: Pilihan Sambal Khas Penyetan (WAJIB) - Multisaluran dengan variasi per platform
insert_mod_group(2, "Pilihan Sambal Khas Penyetan", 1, "Pilih 1 sambal racikan khas cobek", [
    ("Sambal Korek Rawit Bawang (Level Pedas Nampol)", 0, "ON", [
        ("gofood-1", "Sambal Korek Rawit Bawang", 0, "ON"),
        ("grabfood-1", "Sambal Korek Super Pedas", 0, "ON"),
        ("shopeefood-1", "Sambal Korek Jumbo Pedas", 0, "ON")
    ]),
    ("Sambal Terasi Matang (Gurih Pedas Sedang)", 0, "ON", [
        ("gofood-1", "Sambal Terasi Matang", 0, "ON"),
        ("grabfood-1", "Sambal Terasi Gurih Sedang", 0, "ON"),
        ("shopeefood-1", "Sambal Terasi Matang", 0, "ON")
    ]),
    ("Sambal Bawang Segar (Aroma Bawang Gurih)", 0, "ON", [
        ("gofood-1", "Sambal Bawang Segar", 0, "ON"),
        ("grabfood-1", "Sambal Bawang Gurih", 0, "ON"),
        ("shopeefood-1", "Sambal Bawang Ekstra", 0, "ON")
    ]),
    ("Sambal Ijo Khas Lamongan", 0, "ON", [
        ("gofood-1", "Sambal Ijo Khas Lamongan", 0, "ON"),
        ("grabfood-1", "Sambal Ijo Lamongan Segar", 0, "ON")
        # Tidak ada di ShopeeFood
    ]),
    ("Sambal Tomat Segar Manis", 0, "ON", [
        ("grabfood-1", "Sambal Tomat Manis Segar", 0, "ON"),
        ("shopeefood-1", "Sambal Tomat Tidak Pedas", 0, "ON")
        # Tidak ada di GoFood
    ]),
    ("[Eksklusif GoFood] Sambal Bakar Cobek Rempah", 3000, "ON", [
        ("gofood-1", "Sambal Bakar Cobek Rempah (GoFood Promo)", 3000, "ON")
    ]),
    ("[Spesial GrabFood] Sambal Bawang Cumi Asin", 4000, "ON", [
        ("grabfood-1", "Sambal Bawang Cumi Asin Gurih", 4000, "ON")
    ]),
    ("[Promo Shopee] Sambal Matah Pedas Segar", 2000, "ON", [
        ("shopeefood-1", "Sambal Matah Segar Khas Bali", 2000, "ON")
    ])
])

# Group 2: Pilihan Lauk Tambahan Penyet (OPSIONAL) - Multisaluran & eksklusif
insert_mod_group(2, "Pilihan Lauk Tambahan Penyet", 0, "Tambah lauk pendamping lauk cobek", [
    ("Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON", [
        ("gofood-1", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON"),
        ("grabfood-1", "Tambah Tahu Goreng (2 Pcs)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tahu Goreng Gurih (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON", [
        ("gofood-1", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON"),
        ("grabfood-1", "Tambah Tempe Crispy (2 Pcs)", 3000, "ON"),
        ("shopeefood-1", "Tambah Tempe Goreng Crispy (Isi 2)", 3000, "ON")
    ]),
    ("Tambah Terong Goreng Penyet", 5000, "ON", [
        ("gofood-1", "Tambah Terong Goreng Penyet", 5000, "ON"),
        ("grabfood-1", "Tambah Terong Goreng Cobek", 5000, "ON"),
        ("shopeefood-1", "Tambah Terong Goreng Penyet", 5000, "ON")
    ]),
    ("Tambah Telur Dadar / Ceplok", 5000, "ON", [
        ("gofood-1", "Tambah Telur Dadar / Ceplok", 5000, "ON"),
        ("grabfood-1", "Tambah Telur Dadar/Mata Sapi", 5000, "ON"),
        ("shopeefood-1", "Tambah Telur Dadar / Ceplok", 5000, "ON")
    ]),
    ("Tambah Kol Goreng Gurih", 4000, "ON", [
        ("gofood-1", "Tambah Kol Goreng Gurih", 4000, "ON"),
        ("grabfood-1", "Tambah Kol Goreng Krispi", 4000, "ON"),
        ("shopeefood-1", "Tambah Kol Goreng Gurih", 4000, "ON")
    ]),
    ("Tambah Pete Goreng / Bakar", 6000, "ON", [
        ("gofood-1", "Tambah Pete Goreng / Bakar", 6000, "ON"),
        ("grabfood-1", "Tambah Pete Goreng 1 Papan", 6000, "ON"),
        ("shopeefood-1", "Tambah Pete Goreng / Bakar", 6000, "ON")
    ]),
    ("[Promo Grab] Add-on Kulit Ayam Crispy", 7000, "ON", [
        ("grabfood-1", "Add-on Kulit Ayam Crispy Renyah", 7000, "ON")
    ]),
    ("[Shopee Murah] Extra Kerupuk Kaleng (2 Bks)", 4000, "ON", [
        ("shopeefood-1", "Extra Kerupuk Kaleng Putih (2 Bks)", 4000, "ON")
    ])
])

# Group 3: Tingkat Kepedasan Sambal (WAJIB) - Multisaluran
insert_mod_group(2, "Tingkat Kepedasan Sambal", 1, "Pilih level cabe rawit", [
    ("Level 0: Pisah Sambal (Tidak Pedas)", 0, "ON", [
        ("gofood-1", "Level 0: Pisah Sambal", 0, "ON"),
        ("grabfood-1", "Level 0: Sambal Dipisah", 0, "ON"),
        ("shopeefood-1", "Level 0: Pisah Sambal", 0, "ON")
    ]),
    ("Level 1: Pedas Sedang (3 Cabe Rawit)", 0, "ON", [
        ("gofood-1", "Level 1: Pedas Sedang", 0, "ON"),
        ("grabfood-1", "Level 1: Sedang (3 Cabe)", 0, "ON"),
        ("shopeefood-1", "Level 1: Pedas Sedang", 0, "ON")
    ]),
    ("Level 2: Pedas Nampol (7 Cabe Rawit)", 0, "ON", [
        ("gofood-1", "Level 2: Pedas Nampol", 0, "ON"),
        ("grabfood-1", "Level 2: Nampol (7 Cabe)", 0, "ON"),
        ("shopeefood-1", "Level 2: Pedas Nampol", 0, "ON")
    ]),
    ("Level 3: Pedas Mampus Mercon (15 Cabe)", 2000, "ON", [
        ("gofood-1", "Level 3: Pedas Mampus Mercon", 2000, "ON"),
        ("grabfood-1", "Level 3: Ekstra Mercon (15 Cabe)", 2000, "ON"),
        ("shopeefood-1", "Level 3: Pedas Mampus Mercon", 2000, "ON")
    ])
])

# Group 4: [GoFood Exclusive] Pilihan Minuman Hemat (Hanya di GoFood)
insert_mod_group(2, "[GoFood Exclusive] Pilihan Minuman Bundling", 0, "Promo bundling khusus GoFood", [
    ("Bundling Es Teh Manis Segar Jumbo", 4000, "ON", [
        ("gofood-1", "Bundling Es Teh Manis Segar Jumbo", 4000, "ON")
    ]),
    ("Bundling Es Jeruk Murni Peras", 6000, "ON", [
        ("gofood-1", "Bundling Es Jeruk Murni Peras", 6000, "ON")
    ]),
    ("Bundling Es Sinom Asli Surabaya", 7000, "ON", [
        ("gofood-1", "Bundling Es Sinom Asli Surabaya", 7000, "ON")
    ])
])

# Group 5: [GrabFood Promo] Pilihan Karbohidrat Hemat (Hanya di GrabFood)
insert_mod_group(2, "[GrabFood Promo] Pilihan Karbohidrat Hemat", 0, "Promo hemat karbohidrat GrabFood", [
    ("Upgrade ke Nasi Uduk Gurih Wangi", 3000, "ON", [
        ("grabfood-1", "Upgrade ke Nasi Uduk Gurih", 3000, "ON")
    ]),
    ("Tambah 1 Porsi Nasi Putih Pulen", 5000, "ON", [
        ("grabfood-1", "Tambah 1 Porsi Nasi Putih", 5000, "ON")
    ]),
    ("Tambah Lontong Daun Pisang", 3000, "ON", [
        ("grabfood-1", "Tambah Lontong Daun Pisang", 3000, "ON")
    ])
])

# Group 6: [Shopee Murah Lebay] Pilihan Add-On Hemat (Hanya di ShopeeFood)
insert_mod_group(2, "[Shopee Murah Lebay] Pilihan Add-On Hemat", 0, "Add-on kampanye ShopeeFood", [
    ("Ekstra Sambal Bawang Cup Jumbo", 3000, "ON", [
        ("shopeefood-1", "Ekstra Sambal Bawang Cup Jumbo", 3000, "ON")
    ]),
    ("Ekstra Tahu Tempe Mini Box", 5000, "ON", [
        ("shopeefood-1", "Ekstra Tahu Tempe Mini Box", 5000, "ON")
    ])
])

print("Seeded Outlet 2 (Gwalk - Penyetan) modifiers successfully.")


# ==============================================================================
# OUTLET 1: SAMBIKEREP (BAKSO SAPI & CUANKI MAS RIAN)
# ==============================================================================
insert_mod_group(1, "Pilihan Kuah & Racikan Bakso", 1, "Pilih kuah favorit", [
    ("Kuah Kaldu Sapi Gurih Original", 0, "ON", [
        ("gofood-1", "Kuah Kaldu Sapi Gurih Original", 0, "ON"),
        ("grabfood-1", "Kuah Kaldu Sapi Gurih", 0, "ON"),
        ("shopeefood-1", "Kuah Kaldu Sapi Gurih Original", 0, "ON")
    ]),
    ("Kuah Pedas Mercon Rawit", 2000, "ON", [
        ("gofood-1", "Kuah Pedas Mercon Rawit", 2000, "ON"),
        ("grabfood-1", "Kuah Pedas Mercon Cabe Rawit", 2000, "ON"),
        ("shopeefood-1", "Kuah Pedas Mercon Rawit", 2000, "ON")
    ]),
    ("Kuah Taichan Gurih Segar Jeruk Limau", 2000, "ON", [
        ("gofood-1", "Kuah Taichan Gurih Segar", 2000, "ON"),
        ("grabfood-1", "Kuah Taichan Jeruk Limau", 2000, "ON"),
        ("shopeefood-1", "Kuah Taichan Gurih Segar Jeruk Limau", 2000, "ON")
    ]),
    ("[GoFood Spesial] Kuah Rawon Bakso Hitam Gurih", 4000, "ON", [
        ("gofood-1", "Kuah Rawon Bakso Hitam Gurih Khas", 4000, "ON")
    ])
])

insert_mod_group(1, "Pilihan Topping & Isian Bakso", 0, "Topping ekstra pilihan", [
    ("Tambah Bakso Halus Sapi (2 Biji)", 5000, "ON", [
        ("gofood-1", "Tambah Bakso Halus Sapi (2 Biji)", 5000, "ON"),
        ("grabfood-1", "Tambah Bakso Halus Sapi (2 Pcs)", 5000, "ON"),
        ("shopeefood-1", "Tambah Bakso Halus Sapi (2 Biji)", 5000, "ON")
    ]),
    ("Tambah Bakso Urat Jumbo (1 Biji)", 7000, "ON", [
        ("gofood-1", "Tambah Bakso Urat Jumbo (1 Biji)", 7000, "ON"),
        ("grabfood-1", "Tambah Bakso Urat Jumbo Mas Rian", 7000, "ON"),
        ("shopeefood-1", "Tambah Bakso Urat Jumbo (1 Biji)", 7000, "ON")
    ]),
    ("Tambah Pangsit Goreng Renyah (3 Biji)", 5000, "ON", [
        ("gofood-1", "Tambah Pangsit Goreng Renyah (3 Biji)", 5000, "ON"),
        ("grabfood-1", "Tambah Pangsit Goreng Krispi (3 Pcs)", 5000, "ON"),
        ("shopeefood-1", "Tambah Pangsit Goreng Renyah (3 Biji)", 5000, "ON")
    ]),
    ("Tambah Siomay Kukus Ikan Tenggiri", 4000, "ON", [
        ("gofood-1", "Tambah Siomay Kukus Ikan Tenggiri", 4000, "ON"),
        ("grabfood-1", "Tambah Siomay Kukus Ikan", 4000, "ON"),
        ("shopeefood-1", "Tambah Siomay Kukus Ikan Tenggiri", 4000, "ON")
    ]),
    ("Tambah Cuanki Lidah Bandung", 4000, "ON", [
        ("gofood-1", "Tambah Cuanki Lidah Bandung", 4000, "ON"),
        ("grabfood-1", "Tambah Cuanki Lidah Bandung", 4000, "ON"),
        ("shopeefood-1", "Tambah Cuanki Lidah Bandung", 4000, "ON")
    ]),
    ("[Grab Exclusive] Tambah Bakso Keju Mozarella Molor", 6000, "ON", [
        ("grabfood-1", "Tambah Bakso Keju Mozarella Molor", 6000, "ON")
    ])
])

insert_mod_group(1, "[Shopee Promo] Pilihan Minuman Pendamping", 0, "Diskon minuman ShopeeFood", [
    ("Es Teh Manis Dingin Segar", 4000, "ON", [
        ("shopeefood-1", "Es Teh Manis Dingin Segar", 4000, "ON")
    ]),
    ("Es Jeruk Manis Peras Segar", 6000, "ON", [
        ("shopeefood-1", "Es Jeruk Manis Peras Segar", 6000, "ON")
    ]),
    ("Es Teler Spesial Mas Rian Mini", 10000, "ON", [
        ("shopeefood-1", "Es Teler Spesial Mas Rian Mini", 10000, "ON")
    ])
])

print("Seeded Outlet 1 (Sambikerep - Bakso) modifiers successfully.")


# ==============================================================================
# OUTLET 3: NORTHWEST (DEPOT ORIENTAL GOLDEN WOK - CHINESE FOOD)
# ==============================================================================
insert_mod_group(3, "Tingkat Kepedasan Saus Wok", 1, "Pilih tingkat pedas oriental", [
    ("Tidak Pedas (Original Oriental)", 0, "ON", [
        ("gofood-1", "Tidak Pedas (Original Oriental)", 0, "ON"),
        ("grabfood-1", "Tidak Pedas (Original)", 0, "ON"),
        ("shopeefood-1", "Tidak Pedas (Original Oriental)", 0, "ON")
    ]),
    ("Pedas Sedang (Mild Chili)", 0, "ON", [
        ("gofood-1", "Pedas Sedang (Mild Chili)", 0, "ON"),
        ("grabfood-1", "Pedas Sedang (Mild)", 0, "ON"),
        ("shopeefood-1", "Pedas Sedang (Mild Chili)", 0, "ON")
    ]),
    ("Pedas Mantap (Extra Chili Szechuan)", 0, "ON", [
        ("gofood-1", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON"),
        ("grabfood-1", "Pedas Mantap (Extra Szechuan)", 0, "ON"),
        ("shopeefood-1", "Pedas Mantap (Extra Chili Szechuan)", 0, "ON")
    ]),
    ("[Grab Spesial] Level Mala Szechuan Kebas", 3000, "ON", [
        ("grabfood-1", "Level Mala Szechuan Kebas Pedas", 3000, "ON")
    ])
])

insert_mod_group(3, "Pilihan Saus Oriental Khas Wok", 0, "Pilihan saus tambahan khas chef", [
    ("Saus Asam Manis Nanas Segar", 4000, "ON", [
        ("gofood-1", "Saus Asam Manis Nanas Segar", 4000, "ON"),
        ("grabfood-1", "Saus Asam Manis Nanas", 4000, "ON"),
        ("shopeefood-1", "Saus Asam Manis Nanas Segar", 4000, "ON")
    ]),
    ("Saus Mentega Harum Bawang Bombai", 4000, "ON", [
        ("gofood-1", "Saus Mentega Harum Bawang Bombai", 4000, "ON"),
        ("grabfood-1", "Saus Mentega Harum", 4000, "ON"),
        ("shopeefood-1", "Saus Mentega Harum Bawang Bombai", 4000, "ON")
    ]),
    ("Saus Tiram Jamur Gurih", 4000, "ON", [
        ("gofood-1", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("grabfood-1", "Saus Tiram Jamur Gurih", 4000, "ON"),
        ("shopeefood-1", "Saus Tiram Jamur Gurih", 4000, "ON")
    ]),
    ("Saus Telur Asin Creamy Gurih", 6000, "ON", [
        ("gofood-1", "Saus Telur Asin Creamy Gurih", 6000, "ON"),
        ("grabfood-1", "Saus Salted Egg Creamy", 6000, "ON"),
        ("shopeefood-1", "Saus Telur Asin Creamy Gurih", 6000, "ON")
    ]),
    ("[GoFood Exclusive] Saus Blackpepper Lada Hitam", 5000, "ON", [
        ("gofood-1", "Saus Blackpepper Lada Hitam Pedas", 5000, "ON")
    ])
])

insert_mod_group(3, "[Shopee Hemat] Tambahan Dimsum Pendamping", 0, "Dimsum pendamping hemat ShopeeFood", [
    ("Siomay Ayam Udang Dimsum (2 Pcs)", 10000, "ON", [
        ("shopeefood-1", "Siomay Ayam Udang Dimsum (2 Pcs)", 10000, "ON")
    ]),
    ("Hakau Udang Kukus (2 Pcs)", 12000, "ON", [
        ("shopeefood-1", "Hakau Udang Kukus (2 Pcs)", 12000, "ON")
    ]),
    ("Pangsit Udang Goreng Mayonaise (2 Pcs)", 11000, "ON", [
        ("shopeefood-1", "Pangsit Udang Goreng Mayonaise (2 Pcs)", 11000, "ON")
    ])
])

print("Seeded Outlet 3 (Northwest - Chinese Food) modifiers successfully.")

conn.commit()
conn.close()
print("All multiplatform modifiers seeded!")
