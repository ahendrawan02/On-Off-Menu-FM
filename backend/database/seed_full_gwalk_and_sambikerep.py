import sqlite3

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# Ensure columns exist in menu_items
for col, col_def in [('menu_code', 'TEXT'), ('item_type', "TEXT DEFAULT 'Reguler'"), ('branch_note', 'TEXT')]:
    try:
        c.execute(f"ALTER TABLE menu_items ADD COLUMN {col} {col_def};")
    except Exception:
        pass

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

# 2. Update outlets table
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

# 3. Clear menu items and listings for outlet 1 and outlet 2
# (Keep modifiers clean as well)
c.execute("DELETE FROM menu_platform_listings WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (1, 2));")
c.execute("DELETE FROM menu_modifier_relations WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (1, 2));")
c.execute("DELETE FROM menu_items WHERE outlet_id IN (1, 2);")

def insert_item(outlet_id, name, category, p_off, p_on, image, listings_data, agg_status="ON", off_reason=None, menu_code=None, item_type="Reguler", branch_note=None):
    c.execute("""
        INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url, menu_code, item_type, branch_note)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    """, (outlet_id, name, category, p_off, p_on, agg_status, off_reason, image, menu_code, item_type, branch_note))
    menu_id = c.lastrowid
    
    for (plat, custom_name, p_price, status, err) in listings_data:
        c.execute("""
            INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
            VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-2 minutes'), ?)
        """, (menu_id, plat, custom_name, status, status, p_price, err))
    return menu_id

# ==============================================================================
# OUTLET 2: GWALK CITRALAND (PENYETAN UWENAK)
# Channels: Grab 1 (grabfood-1), Shopee 3 (shopeefood-1, shopeefood-2, shopeefood-3)
# Patokan Offline: 20 Menu | Grab: 22 (+2 Bundle) | Shopee1: 18 (-2 Lupa Input) | Shopee2: 23 (+3 Bundle) | Shopee3: 25 (+5 Bundle)
# ==============================================================================

gwalk_master_data = [
    # No, Kode, Nama, Tipe, Harga Offline, Grab, Shopee1, Shopee2, Shopee3, Status/Keterangan, Kategori, Harga Online
    ("GWK-01", "Penyetan Terong Galau", "Reguler", 15000, True, True, True, True, "Menu Khusus Gwalk", "Makanan Utama", 19000),
    ("GWK-02", "Ayam Geprek Sambal Batin", "Reguler", 25000, True, True, True, True, "Ada di 2 Cabang", "Makanan Utama", 31000),
    ("GWK-03", "Lele Terbang Kehabisan Bensin", "Reguler", 18000, True, True, True, True, "Menu Khusus Gwalk", "Makanan Utama", 23000),
    ("GWK-04", "Tahu Tempe Wacana", "Reguler", 10000, True, True, True, True, "Ada di 2 Cabang", "Lauk & Sayur", 13000),
    ("GWK-05", "Nasi Goreng Tanpa Nasi", "Reguler", 22000, True, True, True, True, "Ada di 2 Cabang", "Makanan Utama", 28000),
    ("GWK-06", "Bebek Goreng Lupa Mandi", "Reguler", 32000, True, True, True, True, "Menu Khusus Gwalk", "Makanan Utama", 40000),
    ("GWK-07", "Kol Goreng Krispi Tiba-Tiba", "Reguler", 8000, True, True, True, True, "Ada di 2 Cabang", "Lauk & Sayur", 10000),
    ("GWK-08", "Sambal Korek Overthinking", "Reguler", 5000, True, True, True, True, "Menu Khusus Gwalk", "Lauk & Sayur", 7000),
    ("GWK-09", "Usus Goreng Melingkar Takdir", "Reguler", 12000, True, True, True, True, "Menu Khusus Gwalk", "Lauk & Sayur", 15000),
    ("GWK-10", "Ceker Ayam Drama Korea", "Reguler", 16000, True, True, True, True, "Ada di 2 Cabang", "Makanan Utama", 20000),
    ("GWK-11", "Sayur Asem Kurang Asam", "Reguler", 11000, True, True, True, True, "Menu Khusus Gwalk", "Lauk & Sayur", 14000),
    ("GWK-12", "Peyek Kacang Garing Sendiri", "Reguler", 6000, True, True, True, True, "Ada di 2 Cabang", "Makanan Tambahan", 8000),
    ("GWK-13", "Nasi Putih Sisa Kemarin", "Reguler", 5000, True, True, True, True, "Ada di 2 Cabang", "Makanan Tambahan", 6000),
    ("GWK-14", "Es Teh Panas Dingin", "Reguler", 7000, True, True, True, True, "Ada di 2 Cabang", "Minuman", 9000),
    ("GWK-15", "Es Jeruk Peras Janji Manis", "Reguler", 9000, True, True, True, True, "Ada di 2 Cabang", "Minuman", 11000),
    ("GWK-16", "Kopi Susu Gula Aren Tapi Pahit", "Reguler", 16000, True, True, True, True, "Menu Khusus Gwalk", "Minuman", 20000),
    ("GWK-17", "Teh Tarik Gak Jadi Ditarik", "Reguler", 12000, True, True, True, True, "Menu Khusus Gwalk", "Minuman", 15000),
    ("GWK-18", "Air Putih Rasa Mineral", "Reguler", 4000, True, True, True, True, "Ada di 2 Cabang", "Minuman", 5000),
    ("GWK-19", "Kerupuk Kaleng Angin", "Reguler", 2000, True, False, True, True, "Terlewat di Shopee1", "Makanan Tambahan", 3000),
    ("GWK-20", "Lalapan Daun Seadanya", "Reguler", 6000, True, False, True, True, "Terlewat di Shopee1", "Lauk & Sayur", 8000),
    # BUNDLE OWNER
    ("GWK-B01", "Paket Geprek + Es Teh Bimbang", "Bundle OFD", 0, True, False, False, False, "Bundle Buatan Owner (Grab)", "Paket & Bundle", 35000),
    ("GWK-B02", "Paket Bebek + Kol Krispi", "Bundle OFD", 0, True, False, False, False, "Bundle Buatan Owner (Grab)", "Paket & Bundle", 45000),
    ("GWK-B03", "Paket Terong Galau Komplit", "Bundle OFD", 0, False, False, True, False, "Bundle Buatan Owner (Shopee2)", "Paket & Bundle", 30000),
    ("GWK-B04", "Paket Lele Terbang Berdua", "Bundle OFD", 0, False, False, True, False, "Bundle Buatan Owner (Shopee2)", "Paket & Bundle", 50000),
    ("GWK-B05", "Paket Hemat Akhir Bulan Gwalk", "Bundle OFD", 0, False, False, True, False, "Bundle Buatan Owner (Shopee2)", "Paket & Bundle", 22000),
    ("GWK-B06", "Paket Ceker Drakor + Jeruk", "Bundle OFD", 0, False, False, False, True, "Bundle Buatan Owner (Shopee3)", "Paket & Bundle", 28000),
    ("GWK-B07", "Paket Nasgor Tanpa Nasi + Kopi", "Bundle OFD", 0, False, False, False, True, "Bundle Buatan Owner (Shopee3)", "Paket & Bundle", 42000),
    ("GWK-B08", "Paket Tahu Tempe Ramean", "Bundle OFD", 0, False, False, False, True, "Bundle Buatan Owner (Shopee3)", "Paket & Bundle", 30000),
    ("GWK-B09", "Paket Usus Melingkar + Teh", "Bundle OFD", 0, False, False, False, True, "Bundle Buatan Owner (Shopee3)", "Paket & Bundle", 22000),
    ("GWK-B10", "Paket Sultan Gwalk Kenyang", "Bundle OFD", 0, False, False, False, True, "Bundle Buatan Owner (Shopee3)", "Paket & Bundle", 90000)
]

for code, name, it_type, p_off, in_grab, in_shopee1, in_shopee2, in_shopee3, note, cat, p_on in gwalk_master_data:
    listings = []
    if in_grab:
        listings.append(("grabfood-1", name, p_on, "ON", None))
    if in_shopee1:
        listings.append(("shopeefood-1", name, p_on, "ON", None))
    if in_shopee2:
        listings.append(("shopeefood-2", name, p_on, "ON", None))
    if in_shopee3:
        listings.append(("shopeefood-3", name, p_on, "ON", None))
    
    img = "assets/img/katsu.jpg" if "Ayam" in name or "Bebek" in name or "Lele" in name or "Geprek" in name else ("assets/img/es-teh.jpg" if cat == "Minuman" else "assets/img/nasi.jpg")
    insert_item(2, name, cat, p_off, p_on, img, listings, agg_status="ON", menu_code=code, item_type=it_type, branch_note=note)

print("Inserted Gwalk 30 items accurately.")

# ==============================================================================
# OUTLET 1: SAMBIKEREP (PENYETAN UWENAK)
# Channels: Go 2 (gofood-1, gofood-2), Shopee 4 (shopeefood-1, shopeefood-2, shopeefood-3, shopeefood-4)
# Includes 10 menus that are "Ada di 2 Cabang" matching Gwalk!
# ==============================================================================

sambikerep_channels = ["gofood-1", "gofood-2", "shopeefood-1", "shopeefood-2", "shopeefood-3", "shopeefood-4"]

# The 10 shared menus matching Gwalk
sambikerep_shared_data = [
    ("SBK-02", "Ayam Geprek Sambal Batin", "Reguler", 25000, 31000, "Ada di 2 Cabang", "Makanan Utama", sambikerep_channels),
    ("SBK-04", "Tahu Tempe Wacana", "Reguler", 10000, 13000, "Ada di 2 Cabang", "Lauk & Sayur", sambikerep_channels),
    ("SBK-05", "Nasi Goreng Tanpa Nasi", "Reguler", 22000, 28000, "Ada di 2 Cabang", "Makanan Utama", sambikerep_channels),
    ("SBK-07", "Kol Goreng Krispi Tiba-Tiba", "Reguler", 8000, 10000, "Ada di 2 Cabang", "Lauk & Sayur", sambikerep_channels),
    ("SBK-10", "Ceker Ayam Drama Korea", "Reguler", 16000, 20000, "Ada di 2 Cabang", "Makanan Utama", sambikerep_channels),
    ("SBK-12", "Peyek Kacang Garing Sendiri", "Reguler", 6000, 8000, "Ada di 2 Cabang", "Makanan Tambahan", sambikerep_channels),
    ("SBK-13", "Nasi Putih Sisa Kemarin", "Reguler", 5000, 6000, "Ada di 2 Cabang", "Makanan Tambahan", sambikerep_channels),
    ("SBK-14", "Es Teh Panas Dingin", "Reguler", 7000, 9000, "Ada di 2 Cabang", "Minuman", sambikerep_channels),
    ("SBK-15", "Es Jeruk Peras Janji Manis", "Reguler", 9000, 11000, "Ada di 2 Cabang", "Minuman", sambikerep_channels),
    ("SBK-18", "Air Putih Rasa Mineral", "Reguler", 4000, 5000, "Ada di 2 Cabang", "Minuman", sambikerep_channels)
]

for code, name, it_type, p_off, p_on, note, cat, channels in sambikerep_shared_data:
    listings = [(ch, name, p_on, "ON", None) for ch in channels]
    img = "assets/img/katsu.jpg" if "Ayam" in name or "Ceker" in name else ("assets/img/es-teh.jpg" if cat == "Minuman" else "assets/img/nasi.jpg")
    insert_item(1, name, cat, p_off, p_on, img, listings, agg_status="ON", menu_code=code, item_type=it_type, branch_note=note)

# Sambikerep-specific penyetan items and partial listings
sambikerep_specific = [
    ("SBK-01", "Penyetan Lele Sambikerep Gurih", "Reguler", 18000, 22000, "Menu Khusus Sambikerep", "Makanan Utama", sambikerep_channels),
    ("SBK-03", "Bebek Kremes Sambal Korek Sambikerep", "Reguler", 32000, 39000, "Menu Khusus Sambikerep", "Makanan Utama", sambikerep_channels),
    ("SBK-06", "Sayur Asem Khas Sambikerep", "Reguler", 10000, 13000, "Menu Khusus Sambikerep", "Lauk & Sayur", ["shopeefood-1", "shopeefood-2", "shopeefood-3", "shopeefood-4"]), # Shopee only
    ("SBK-08", "Terong Goreng Sambal Bawang Sambikerep", "Reguler", 9000, 11000, "Menu Khusus Sambikerep", "Lauk & Sayur", ["gofood-1", "gofood-2"]), # GoFood only
    ("SBK-09", "Cah Kangkung Belacan Sambikerep", "Reguler", 14000, 18000, "Menu Khusus Sambikerep", "Lauk & Sayur", ["gofood-2", "shopeefood-2", "shopeefood-4"]),
    # Bundles for Sambikerep
    ("SBK-B01", "Paket Kenyang Geprek Sambikerep", "Bundle OFD", 0, 35000, "Bundle Buatan Owner (GoFood 1)", "Paket & Bundle", ["gofood-1"]),
    ("SBK-B02", "Paket Bebek Mercon Sambikerep", "Bundle OFD", 0, 45000, "Bundle Buatan Owner (GoFood 2)", "Paket & Bundle", ["gofood-2"]),
    ("SBK-B03", "Paket Pelajar Hemat Sambikerep", "Bundle OFD", 0, 25000, "Bundle Buatan Owner (Shopee 1)", "Paket & Bundle", ["shopeefood-1"]),
    ("SBK-B04", "Paket Lele Berdua Sambikerep", "Bundle OFD", 0, 48000, "Bundle Buatan Owner (Shopee 2)", "Paket & Bundle", ["shopeefood-2"]),
    ("SBK-B05", "Paket Super Hemat Sambikerep", "Bundle OFD", 0, 22000, "Bundle Buatan Owner (Shopee 3)", "Paket & Bundle", ["shopeefood-3"]),
    ("SBK-B06", "Paket Sultan Sambikerep Kenyang", "Bundle OFD", 0, 85000, "Bundle Buatan Owner (Shopee 4)", "Paket & Bundle", ["shopeefood-4"])
]

for code, name, it_type, p_off, p_on, note, cat, channels in sambikerep_specific:
    listings = [(ch, name, p_on, "ON", None) for ch in channels]
    img = "assets/img/katsu.jpg" if "Ayam" in name or "Bebek" in name or "Lele" in name or "Geprek" in name else ("assets/img/es-teh.jpg" if cat == "Minuman" else "assets/img/nasi.jpg")
    insert_item(1, name, cat, p_off, p_on, img, listings, agg_status="ON", menu_code=code, item_type=it_type, branch_note=note)

print("Inserted Sambikerep items accurately.")

conn.commit()
conn.close()
print("All Gwalk and Sambikerep items seeded successfully into SQLite!")
