import sqlite3
import random
from datetime import datetime

DB_PATH = "./backend/database/foodmaster.sqlite"

conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Update outlets table
c.execute("""
UPDATE outlets SET 
    resto_name = 'Waroenk Penyetan Uwenak', 
    outlet_name = 'Penyetan Uwenak - Sambikerep', 
    theme = 'Penyetan' 
WHERE id = 1;
""")

c.execute("""
UPDATE outlets SET 
    resto_name = 'Bakso Sapi & Cuanki Mas Rian', 
    outlet_name = 'Bakso Mas Rian - Gwalk Citraland', 
    theme = 'Bakso' 
WHERE id = 2;
""")

c.execute("""
UPDATE outlets SET 
    resto_name = 'Depot Oriental Golden Wok', 
    outlet_name = 'Golden Wok Chinese Food - Northwest Pakuwon', 
    theme = 'Chinese Food' 
WHERE id = 3;
""")

# 2. Clear menu items and listings for outlet 2 and 3
c.execute("DELETE FROM menu_platform_listings WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (2, 3));")
c.execute("DELETE FROM menu_modifier_relations WHERE menu_item_id IN (SELECT id FROM menu_items WHERE outlet_id IN (2, 3));")
c.execute("DELETE FROM menu_items WHERE outlet_id IN (2, 3);")

# 3. Data for Outlet 2: Bakso Sapi & Cuanki Mas Rian (Gwalk)
bakso_items = [
    # [name, category, offline_price, online_price, image, variations_dict, is_identical_all]
    ("Bakso Campur Halus & Urat", "Makanan Utama", 20000, 24000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Campur Halus & Urat",
        "grabfood-2": "Bakso Campur Spesial Mas Rian",
        "grabfood-3": "Paket Bakso Campur Halus Urat + Es Teh",
        "shopeefood-1": "Bakso Campur Halus & Urat",
        "shopeefood-2": "Bakso Campur Komplit Kuah Kaldu",
        "shopeefood-3": "Bakso Campur Sapi Asli"
    }, False),
    ("Bakso Urat Jumbo Sapi", "Makanan Utama", 23000, 27000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Urat Jumbo Sapi",
        "grabfood-2": "Bakso Urat Jumbo Mantap",
        "grabfood-3": "Bakso Urat Sapi Spesial Jumbo",
        "shopeefood-1": "Bakso Urat Jumbo Sapi",
        "shopeefood-2": "Bakso Urat Jumbo Daging Asli",
        "shopeefood-3": "Bakso Urat Jumbo Kuah Gurih"
    }, False),
    ("Bakso Halus Kuah Sapi", "Makanan Utama", 19000, 23000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Halus Kuah Sapi",
        "grabfood-2": "Bakso Halus Daging Sapi",
        "grabfood-3": "Bakso Halus Kuah Kaldu Gurih",
        "shopeefood-1": "Bakso Halus Kuah Sapi",
        "shopeefood-2": "Paket Bakso Halus Kuah Sapi",
        "shopeefood-3": "Bakso Sapi Halus Lembut"
    }, False),
    ("Bakso Granat Mercon Pedas", "Makanan Utama", 24000, 28000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Granat Mercon Pedas",
        "grabfood-2": "Bakso Granat Cabe Rawit Melimpah",
        "grabfood-3": "Bakso Pedas Mercon Granat",
        "shopeefood-1": "Bakso Granat Mercon Pedas",
        "shopeefood-2": "Bakso Granat Mercon Level Pedas",
        "shopeefood-3": "Bakso Granat Pedas Nampol"
    }, False),
    ("Bakso Telur Ayam Utuh", "Makanan Utama", 22000, 26000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Telur Ayam Utuh",
        "grabfood-2": "Bakso Isi Telur Ayam Utuh",
        "grabfood-3": "Bakso Telur Rebus Utuh",
        "shopeefood-1": "Bakso Telur Ayam Utuh",
        "shopeefood-2": "Bakso Telur Ayam Gurih",
        "shopeefood-3": "Bakso Telur Ayam Mantap"
    }, False),
    ("Bakso Keju Mozarella Lumer", "Makanan Utama", 25000, 29000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Bakso Keju Mozarella Lumer",
        "grabfood-2": "Bakso Isi Keju Mozarella Molor",
        "grabfood-3": "Bakso Keju Melted Lumer",
        "shopeefood-1": "Bakso Keju Mozarella Lumer",
        "shopeefood-2": "Bakso Keju Mozarella Lumer Gurih",
        "shopeefood-3": "Bakso Mozarella Molor Lumer"
    }, False),
    ("Cuanki Bandung Kuah Gurih", "Makanan Utama", 18000, 22000, "assets/img/nasgor.jpg", {
        "grabfood-1": "Cuanki Bandung Kuah Gurih",
        "grabfood-2": "Cuanki Asli Bandung Komplit",
        "grabfood-3": "Cuanki Kuah Kaldu Spesial",
        "shopeefood-1": "Cuanki Bandung Kuah Gurih",
        "shopeefood-2": "Cuanki Bandung Komplit Siomay Tahu",
        "shopeefood-3": "Cuanki Kuah Gurih Bandung"
    }, False),
    ("Mie Ayam Bakso Komplit", "Makanan Utama", 21000, 25000, "assets/img/mie-goreng.jpg", {
        "grabfood-1": "Mie Ayam Bakso Komplit",
        "grabfood-2": "Mie Ayam Pangsit & Bakso Sapi",
        "grabfood-3": "Mie Ayam Jamur + Bakso Halus",
        "shopeefood-1": "Mie Ayam Bakso Komplit",
        "shopeefood-2": "Mie Ayam Kuah Bakso Sapi",
        "shopeefood-3": "Mie Ayam Bakso Porsi Kenyang"
    }, False),
    # System Identical Items (Nama Sama Persis di Seluruh Saluran)
    ("Tahu Bakso Kukus Sapi", "Camilan", 12000, 15000, "assets/img/tahu.jpg", {}, True),
    ("Pangsit Goreng Crispy (3 Pcs)", "Camilan", 10000, 12000, "assets/img/tahu.jpg", {}, True),
    ("Bakso Goreng Mekar Crispy", "Camilan", 15000, 18000, "assets/img/tahu.jpg", {}, True),
    ("Siomay Kukus Ikan & Ayam", "Camilan", 14000, 17000, "assets/img/tahu.jpg", {}, True),
    ("Lontong Daun Pisang", "Makanan Tambahan", 4000, 5000, "assets/img/nasi.jpg", {}, True),
    ("Nasi Putih Pulen", "Makanan Tambahan", 5000, 6000, "assets/img/nasi.jpg", {}, True),
    ("Kerupuk Putih Kaleng", "Makanan Tambahan", 2000, 3000, "assets/img/nasi.jpg", {}, True),
    ("Es Teler Durian Spesial", "Minuman", 18000, 22000, "assets/img/esteh.jpg", {}, True),
    ("Es Campur Manis Surabaya", "Minuman", 15000, 18000, "assets/img/esteh.jpg", {}, True),
    ("Es Jeruk Peras Murni", "Minuman", 8000, 10000, "assets/img/lemontea.jpg", {}, True),
    ("Es Teh Manis Segar", "Minuman", 5000, 6000, "assets/img/esteh.jpg", {}, True),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/esteh.jpg", {}, True),
]

# Seed Outlet 2
gwk_plats = ["grabfood-1", "grabfood-2", "grabfood-3", "shopeefood-1", "shopeefood-2", "shopeefood-3"]

for item_idx, (base_name, category, p_off, p_on, img, var_dict, is_identical) in enumerate(bakso_items):
    # Some items OFF for testing
    status = "ON"
    off_err = None
    if item_idx == 5: # Bakso Keju
        status = "OFF"
        off_err = "Keju mozarella habis dari supplier"
    elif item_idx == 15: # Es Teler Durian
        status = "OFF"
        off_err = "Durian montong habis"

    if is_identical:
        # 1 menu item with multiple platform listings
        c.execute("""
            INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        """, (2, base_name, category, p_off, p_on, status, off_err, img))
        m_id = c.lastrowid
        for plat in gwk_plats:
            c.execute("""
                INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
                VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-5 minutes'), ?)
            """, (m_id, plat, base_name, status, status, p_on, off_err))
    else:
        # Platform specific variations (Separate menu cards when name is different)
        created_menu_map = {}
        for plat in gwk_plats:
            c_name = var_dict.get(plat, base_name)
            p_status = status
            p_err = off_err
            if item_idx == 3 and plat in ["grabfood-2", "shopeefood-3"]: # Granat off di channel tertentu
                p_status = "OFF"
                p_err = "Cabai rawit merah habis"

            if c_name not in created_menu_map:
                c.execute("""
                    INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
                """, (2, c_name, category, p_off, p_on, p_status, p_err, img))
                created_menu_map[c_name] = c.lastrowid

            menu_id = created_menu_map[c_name]
            c.execute("""
                INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
                VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-5 minutes'), ?)
            """, (menu_id, plat, c_name, p_status, p_status, p_on, p_err))

# 4. Data for Outlet 3: Depot Oriental Golden Wok (Northwest Pakuwon)
chinese_items = [
    ("Nasi Goreng Yang Chow", "Makanan Utama", 28000, 34000, "assets/img/nasgor.jpg", {
        "gofood-1": "Nasi Goreng Yang Chow",
        "gofood-2": "Nasgor Yang Chow Oriental Spesial",
        "grabfood-1": "Nasi Goreng Yang Chow Halal",
        "grabfood-2": "Yang Chow Fried Rice Special",
        "grabfood-3": "Nasi Goreng Yang Chow Komplit",
        "shopeefood-1": "Nasi Goreng Yang Chow",
        "shopeefood-2": "Nasgor Yang Chow Porsi Kenyang",
        "shopeefood-3": "Nasi Goreng Yang Chow Telur & Udang"
    }, False),
    ("Nasi Goreng Seafood Hongkong", "Makanan Utama", 32000, 38000, "assets/img/nasgor.jpg", {
        "gofood-1": "Nasi Goreng Seafood Hongkong",
        "gofood-2": "Nasgor Seafood Ala Hongkong",
        "grabfood-1": "Hongkong Seafood Fried Rice",
        "grabfood-2": "Nasi Goreng Seafood Cumi Udang",
        "grabfood-3": "Nasgor Hongkong Seafood Gurih",
        "shopeefood-1": "Nasi Goreng Seafood Hongkong",
        "shopeefood-2": "Nasi Goreng Seafood Hongkong Spesial",
        "shopeefood-3": "Nasgor Seafood Hongkong Mantap"
    }, False),
    ("Koloke Ayam Crispy Saus Nanas", "Makanan Utama", 30000, 36000, "assets/img/katsu.jpg", {
        "gofood-1": "Koloke Ayam Crispy Saus Nanas",
        "gofood-2": "Ayam Koloke Asam Manis Nanas",
        "grabfood-1": "Sweet & Sour Chicken Koloke",
        "grabfood-2": "Koloke Ayam Saus Merah Segar",
        "grabfood-3": "Ayam Kuluyuk / Koloke Crispy",
        "shopeefood-1": "Koloke Ayam Crispy Saus Nanas",
        "shopeefood-2": "Koloke Ayam Renyah Asam Manis",
        "shopeefood-3": "Koloke Ayam Saus Nanas Komplit"
    }, False),
    ("Fuyunghai Kepiting Saus Asam Manis", "Makanan Utama", 32000, 38000, "assets/img/nasgor.jpg", {
        "gofood-1": "Fuyunghai Kepiting Saus Asam Manis",
        "gofood-2": "Fuyunghai Daging Kepiting Gurih",
        "grabfood-1": "Crab Meat Egg Fuyunghai",
        "grabfood-2": "Fuyunghai Telur Tebal Kepiting",
        "grabfood-3": "Fuyunghai Kepiting Saus Merah",
        "shopeefood-1": "Fuyunghai Kepiting Saus Asam Manis",
        "shopeefood-2": "Fuyunghai Kepiting Super Tebal",
        "shopeefood-3": "Fuyunghai Kepiting Saus Tomat Nanas"
    }, False),
    ("Capcay Kuah Kental Seafood", "Makanan Utama", 28000, 34000, "assets/img/nasgor.jpg", {
        "gofood-1": "Capcay Kuah Kental Seafood",
        "gofood-2": "Capcay Kuah Seafood Komplit",
        "grabfood-1": "Seafood Capcay Kuah Gurih",
        "grabfood-2": "Capcay Kuah Kental Sayur Segar",
        "grabfood-3": "Capcay Seafood Kuah Telur",
        "shopeefood-1": "Capcay Kuah Kental Seafood",
        "shopeefood-2": "Capcay Kuah Seafood Porsi Besar",
        "shopeefood-3": "Capcay Sayur & Seafood Kuah"
    }, False),
    ("Ayam Saus Mentega Oriental", "Makanan Utama", 30000, 36000, "assets/img/katsu.jpg", {
        "gofood-1": "Ayam Saus Mentega Oriental",
        "gofood-2": "Ayam Goreng Mentega Gurih Harum",
        "grabfood-1": "Butter Sauce Chicken Oriental",
        "grabfood-2": "Ayam Kecap Mentega Wangi",
        "grabfood-3": "Ayam Bumbu Mentega Gurih",
        "shopeefood-1": "Ayam Saus Mentega Oriental",
        "shopeefood-2": "Ayam Masak Mentega Saus Manis Gurih",
        "shopeefood-3": "Ayam Goreng Saus Mentega"
    }, False),
    ("Mie Goreng Hokkien Seafood", "Makanan Utama", 30000, 36000, "assets/img/mie-goreng.jpg", {
        "gofood-1": "Mie Goreng Hokkien Seafood",
        "gofood-2": "Hokkien Noodle Seafood Spesial",
        "grabfood-1": "Mie Hokkien Seafood Gurih Mantap",
        "grabfood-2": "Mie Basah Hokkien Seafood",
        "grabfood-3": "Bakmi Hokkien Seafood Komplit",
        "shopeefood-1": "Mie Goreng Hokkien Seafood",
        "shopeefood-2": "Mie Goreng Hokkien Cumi & Udang",
        "shopeefood-3": "Mie Hokkien Seafood Khas Oriental"
    }, False),
    ("Kwetiau Goreng Daging Sapi", "Makanan Utama", 32000, 38000, "assets/img/mie-goreng.jpg", {
        "gofood-1": "Kwetiau Goreng Daging Sapi",
        "gofood-2": "Kwetiau Sapi Goreng Gurih Wok",
        "grabfood-1": "Beef Fried Kwetiau Wok Hei",
        "grabfood-2": "Kwetiau Goreng Daging Sapi Empuk",
        "grabfood-3": "Kwetiau Sapi Spesial Goreng",
        "shopeefood-1": "Kwetiau Goreng Daging Sapi",
        "shopeefood-2": "Kwetiau Goreng Sapi Porsi Kenyang",
        "shopeefood-3": "Kwetiau Goreng Daging Sapi Mantap"
    }, False),
    # System Identical Items for Chinese Food (Nama Sama Persis di Seluruh Saluran)
    ("Capcay Goreng Jawa Gurih", "Makanan Utama", 26000, 32000, "assets/img/nasgor.jpg", {}, True),
    ("Bistik Daging Sapi Oriental", "Makanan Utama", 40000, 48000, "assets/img/nasgor.jpg", {}, True),
    ("Kwetiau Siram Seafood", "Makanan Utama", 32000, 38000, "assets/img/mie-goreng.jpg", {}, True),
    ("Sapo Tahu Seafood Hotpot", "Makanan Utama", 35000, 42000, "assets/img/nasgor.jpg", {}, True),
    ("Siomay Dimsum Ayam Udang (4 Pcs)", "Camilan", 18000, 22000, "assets/img/tahu.jpg", {}, True),
    ("Hakau Udang Lembut (3 Pcs)", "Camilan", 20000, 24000, "assets/img/tahu.jpg", {}, True),
    ("Pangsit Udang Goreng Mayonaise", "Camilan", 18000, 22000, "assets/img/tahu.jpg", {}, True),
    ("Lumpia Kulit Tahu Crispy", "Camilan", 18000, 22000, "assets/img/tahu.jpg", {}, True),
    ("Nasi Putih Jasmine", "Makanan Tambahan", 6000, 7000, "assets/img/nasi.jpg", {}, True),
    ("Es Liang Teh Herbal Dingin", "Minuman", 10000, 12000, "assets/img/esteh.jpg", {}, True),
    ("Es Kietna Jeruk Kasturi Asli", "Minuman", 12000, 15000, "assets/img/lemontea.jpg", {}, True),
    ("Es Teh Manis Melati", "Minuman", 6000, 7000, "assets/img/esteh.jpg", {}, True),
    ("Teh Krisan Hangat (Chrysanthemum)", "Minuman", 8000, 10000, "assets/img/esteh.jpg", {}, True),
    ("Air Mineral 600ml", "Minuman", 4000, 5000, "assets/img/esteh.jpg", {}, True),
]

# Seed Outlet 3
nwp_plats = ["gofood-1", "gofood-2", "grabfood-1", "grabfood-2", "grabfood-3", "shopeefood-1", "shopeefood-2", "shopeefood-3"]

for item_idx, (base_name, category, p_off, p_on, img, var_dict, is_identical) in enumerate(chinese_items):
    status = "ON"
    off_err = None
    if item_idx == 3: # Fuyunghai Kepiting
        status = "OFF"
        off_err = "Daging kepiting segar habis"
    elif item_idx == 13: # Sapo Tahu
        status = "OFF"
        off_err = "Tofu jepang habis"

    if is_identical:
        c.execute("""
            INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
        """, (3, base_name, category, p_off, p_on, status, off_err, img))
        m_id = c.lastrowid
        for plat in nwp_plats:
            c.execute("""
                INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
                VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-5 minutes'), ?)
            """, (m_id, plat, base_name, status, status, p_on, off_err))
    else:
        created_menu_map = {}
        for plat in nwp_plats:
            c_name = var_dict.get(plat, base_name)
            p_status = status
            p_err = off_err
            if item_idx == 1 and plat in ["shopeefood-2", "grabfood-3"]:
                p_status = "OFF"
                p_err = "Cumi & udang sedang habis"

            if c_name not in created_menu_map:
                c.execute("""
                    INSERT INTO menu_items (outlet_id, name, category, price_offline, price_online, aggregate_status, off_reason, reminder_hours, image_url)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
                """, (3, c_name, category, p_off, p_on, p_status, p_err, img))
                created_menu_map[c_name] = c.lastrowid

            menu_id = created_menu_map[c_name]
            c.execute("""
                INSERT INTO menu_platform_listings (menu_item_id, platform, custom_name, status, desired_status, price, last_sync_at, error_detail)
                VALUES (?, ?, ?, ?, ?, ?, datetime('now', '-5 minutes'), ?)
            """, (menu_id, plat, c_name, p_status, p_status, p_on, p_err))

conn.commit()
print("Successfully seeded 3 themed restaurants!")

c.execute("SELECT outlet_id, count(*) FROM menu_items GROUP BY outlet_id")
print("After count:", c.fetchall())

conn.close()
