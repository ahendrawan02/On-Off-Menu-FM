import sqlite3

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# Sambikerep 33 Menus from PDF
# Format: (code, name, type, offline_price, online_price, category, note, channels_dict)
# channels: go1, go2, shopee1, shopee2, shopee3, shopee4

items = [
    # 1-25 Reguler
    ("SBK-01", "Lele Panggang Salah Server", "Reguler", 19000, 24000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-02", "Ayam Geprek Sambal Batin", "Reguler", 25000, 31000, "Makanan Utama", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-03", "Bakso Kosong Melompong", "Reguler", 15000, 19000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-04", "Tahu Tempe Wacana", "Reguler", 10000, 13000, "Camilan & Tambahan", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-05", "Nasi Goreng Tanpa Nasi", "Reguler", 22000, 28000, "Makanan Utama", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-06", "Sate Kambing Tanpa Daging", "Reguler", 35000, 44000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-07", "Kol Goreng Krispi Tiba-Tiba", "Reguler", 8000, 10000, "Camilan & Tambahan", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-08", "Mie Instan Rebus Kuah Kering", "Reguler", 14000, 18000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-09", "Ayam Bakar Arang Mantan", "Reguler", 28000, 35000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-10", "Ceker Ayam Drama Korea", "Reguler", 16000, 20000, "Makanan Utama", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-11", "Nasi Uduk Tanpa Uduk", "Reguler", 13000, 16000, "Makanan Utama", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-12", "Peyek Kacang Garing Sendiri", "Reguler", 6000, 8000, "Camilan & Tambahan", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-13", "Nasi Putih Sisa Kemarin", "Reguler", 5000, 6000, "Camilan & Tambahan", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-14", "Es Teh Panas Dingin", "Reguler", 7000, 9000, "Minuman", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-15", "Es Jeruk Peras Janji Manis", "Reguler", 9000, 11000, "Minuman", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-16", "Jus Alpukat Kocok Emosi", "Reguler", 17000, 22000, "Minuman", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-17", "Es Campur Tanpa Santan", "Reguler", 14000, 18000, "Minuman", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-18", "Air Putih Rasa Mineral", "Reguler", 4000, 5000, "Minuman", "Ada di 2 Cabang",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-19", "Roti Bakar Gosong Estetik", "Reguler", 18000, 23000, "Camilan & Tambahan", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    ("SBK-20", "Tempe Mendoan Setengah Matang Hati", "Reguler", 11000, 14000, "Camilan & Tambahan", "Menu Khusus Sambikerep",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": True, "shopeefood-4": True}),
    
    # 21-25 Items with Lupa Input
    ("SBK-21", "Sambal Matah Air Mata", "Reguler", 6000, 8000, "Camilan & Tambahan", "Terlewat di Shopee3",
     {"gofood-1": True, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": True}),
    ("SBK-22", "Kerupuk Kaleng Angin", "Reguler", 2000, 3000, "Camilan & Tambahan", "Terlewat di Go1 & Shopee3",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": True}),
    ("SBK-23", "Lalapan Daun Seadanya", "Reguler", 6000, 8000, "Camilan & Tambahan", "Terlewat di Go1 & Shopee3",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": True}),
    ("SBK-24", "Telur Ceplok Setengah Sadar", "Reguler", 8000, 10000, "Camilan & Tambahan", "Terlewat di Go1 & Shopee3",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": True}),
    ("SBK-25", "Krupuk Udang Tanpa Udang", "Reguler", 4000, 5000, "Camilan & Tambahan", "Terlewat di Go1, Shopee3, Shopee4",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": True, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),

    # 26-33 Bundle OFD items
    ("SBK-B01", "Paket Lele Panggang + Es Teh", "Bundle OFD", None, 25000, "Paket Bundle", "Bundle Buatan Owner (Go2)",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": False, "shopeefood-2": False, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B02", "Paket Bakso Kosong + Jus Emosi", "Bundle OFD", None, 30000, "Paket Bundle", "Bundle Buatan Owner (Go2)",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": False, "shopeefood-2": False, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B03", "Paket Ayam Bakar Arang Komplit", "Bundle OFD", None, 35000, "Paket Bundle", "Bundle Buatan Owner (Go2)",
     {"gofood-1": False, "gofood-2": True, "shopeefood-1": False, "shopeefood-2": False, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B04", "Paket Sate Tanpa Daging Berdua", "Bundle OFD", None, 45000, "Paket Bundle", "Bundle Buatan Owner (Shopee2)",
     {"gofood-1": False, "gofood-2": False, "shopeefood-1": False, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B05", "Paket Roti Bakar + Es Campur", "Bundle OFD", None, 30000, "Paket Bundle", "Bundle Buatan Owner (Shopee2)",
     {"gofood-1": False, "gofood-2": False, "shopeefood-1": False, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B06", "Paket Mie Kuah Kering + Telur", "Bundle OFD", None, 22000, "Paket Bundle", "Bundle Buatan Owner (Shopee2)",
     {"gofood-1": False, "gofood-2": False, "shopeefood-1": False, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B07", "Paket Nasi Uduk Tanpa Uduk Hemat", "Bundle OFD", None, 20000, "Paket Bundle", "Bundle Buatan Owner (Shopee2)",
     {"gofood-1": False, "gofood-2": False, "shopeefood-1": False, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),
    ("SBK-B08", "Paket Sultan Sambikerep Kenyang", "Bundle OFD", None, 48000, "Paket Bundle", "Bundle Buatan Owner (Shopee2)",
     {"gofood-1": False, "gofood-2": False, "shopeefood-1": False, "shopeefood-2": True, "shopeefood-3": False, "shopeefood-4": False}),
]

# 1. Clear existing menu items and listings for outlet 1 (Sambikerep)
c.execute("DELETE FROM menu_platform_listings WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id = 1)")
c.execute("DELETE FROM menu_items WHERE outlet_id = 1")

# 2. Insert items and platform listings
for code, name, itype, p_off, p_on, cat, note, channels in items:
    c.execute("""
        INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, menu_code, item_type, branch_note)
        VALUES (1, ?, ?, ?, ?, 'ON', ?, ?, ?)
    """, (name, cat, p_off, p_on, code, itype, note))
    menu_id = c.lastrowid

    for ch, is_on in channels.items():
        if is_on:
            c.execute("""
                INSERT INTO menu_platform_listings (menu_item_id, platform, status, desired_status, price, last_sync_at, custom_name)
                VALUES (?, ?, 'ON', 'ON', ?, datetime('now'), ?)
            """, (menu_id, ch, p_on, name))

conn.commit()

# Print verification
c.execute("SELECT COUNT(*) FROM menu_items WHERE outlet_id = 1")
print(f"Total Menu Sambikerep: {c.fetchone()[0]}")

c.execute("SELECT platform, COUNT(*) FROM menu_platform_listings mpl JOIN menu_items mi ON mpl.menu_item_id=mi.id WHERE mi.outlet_id=1 GROUP BY platform ORDER BY platform")
for r in c.fetchall():
    print(f"  Channel {r[0]}: {r[1]} items")

conn.close()
print("Done seeding Sambikerep master menus!")
