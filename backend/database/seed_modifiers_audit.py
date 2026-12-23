import sqlite3

DB_PATH = "./backend/database/foodmaster.sqlite"
conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

# 1. Clear existing modifier data for outlet 1 and 2
c.execute("DELETE FROM menu_modifier_relations WHERE modifier_group_id IN (SELECT id FROM modifier_groups WHERE outlet_id IN (1, 2))")
c.execute("DELETE FROM modifier_option_platform_listings WHERE modifier_option_id IN (SELECT id FROM modifier_options WHERE modifier_group_id IN (SELECT id FROM modifier_groups WHERE outlet_id IN (1, 2)))")
c.execute("DELETE FROM modifier_options WHERE modifier_group_id IN (SELECT id FROM modifier_groups WHERE outlet_id IN (1, 2))")
c.execute("DELETE FROM modifier_groups WHERE outlet_id IN (1, 2)")

# Helper to find menu_id by outlet and code/name
def get_menu_id(outlet_id, code_or_name):
    c.execute("SELECT id FROM menu_items WHERE outlet_id = ? AND (menu_code = ? OR name LIKE ?)", (outlet_id, code_or_name, f"%{code_or_name}%"))
    row = c.fetchone()
    return row[0] if row else None

# Helper to get all penyetan menu ids for an outlet
def get_penyetan_menu_ids(outlet_id):
    c.execute("SELECT id FROM menu_items WHERE outlet_id = ? AND item_type = 'Reguler'", (outlet_id,))
    return [r[0] for r in c.fetchall()]

# Helper to get all bundle menu ids for an outlet
def get_bundle_menu_ids(outlet_id):
    c.execute("SELECT id FROM menu_items WHERE outlet_id = ? AND item_type = 'Bundle OFD'", (outlet_id,))
    return [r[0] for r in c.fetchall()]

# Helper to get all menu ids for an outlet
def get_all_menu_ids(outlet_id):
    c.execute("SELECT id FROM menu_items WHERE outlet_id = ?", (outlet_id,))
    return [r[0] for r in c.fetchall()]

# ==============================================================
# SEED GWALK (Outlet 2)
# ==============================================================
gwalk_groups = [
    {
        "name": "Level Pedas Batin",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["GWK-02"],
        "options": [
            {
                "code": "MOD-G01", "name": "Level 0 (Cupu)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "BUG: Shopee2 jadi Opsional (bisa order tanpa level)",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Opsional (0-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                ]
            },
            {
                "code": "MOD-G02", "name": "Level 5 (Nangis Pojokan)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "HARGA ACAK: Offline gratis, OFD beda-beda semua",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 2000),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Opsional (0-1)", 3000),
                    ("shopeefood-3", "Wajib (1-1)", 5000),
                ]
            },
            {
                "code": "MOD-G03", "name": "Level 10 (Panggil Damkar)", "off_price": 2000, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "LUPA INPUT di Shopee1",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 4000),
                    # shopeefood-1: LUPA INPUT
                    ("shopeefood-2", "Opsional (0-1)", 5000),
                    ("shopeefood-3", "Wajib (1-1)", 7000),
                ]
            }
        ]
    },
    {
        "name": "Pilih Sambal",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["GWK-01"],
        "options": [
            {
                "code": "MOD-G04", "name": "Sambal Korek Overthinking", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "BUG: Shopee2 Max 3 (pelanggan bisa ambil 3 sambal gratis)",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-3)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                ]
            }
        ]
    },
    {
        "name": "Pilih Sambel (DUPLIKAT TYPO)",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["GWK-03"],
        "options": [
            {
                "code": "MOD-G05", "name": "Sambel Terasi Galau", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "DUPLIKAT GRUP: Nama grup typo 'Sambel' & hilang di 2 saluran",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    # shopeefood-1: LUPA INPUT
                    ("shopeefood-2", "Wajib (1-1)", 2000),
                    # shopeefood-3: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Ekstra Topping Horor",
        "is_mandatory": 0,
        "description": "Aturan: Opsional (Min 0, Max 3)",
        "menus": "ALL_PENYETAN",
        "options": [
            {
                "code": "MOD-G06", "name": "Kol Goreng Krispi", "off_price": 5000, "off_rule": "Opsional (Min 0, Max 3)",
                "note": "FATAL: Shopee2 jadi WAJIB beli kol goreng!",
                "listings": [
                    ("grabfood-1", "Opsional (0-3)", 7000),
                    ("shopeefood-1", "Opsional (0-1)", 6000),
                    ("shopeefood-2", "WAJIB (1-3)", 8000),
                    ("shopeefood-3", "Opsional (0-3)", 7500),
                ]
            },
            {
                "code": "MOD-G07", "name": "Usus Melingkar Ekstra", "off_price": 7000, "off_rule": "Opsional (Min 0, Max 3)",
                "note": "LUPA INPUT di Shopee1 & terpaksa ikut wajib di Shopee2",
                "listings": [
                    ("grabfood-1", "Opsional (0-3)", 9000),
                    # shopeefood-1: LUPA INPUT
                    ("shopeefood-2", "WAJIB (1-3)", 10000),
                    ("shopeefood-3", "Opsional (0-3)", 9500),
                ]
            },
            {
                "code": "MOD-G08", "name": "Petai Bakar (Napas Naga)", "off_price": 6000, "off_rule": "Opsional (Min 0, Max 3)",
                "note": "Cuma di-input di Shopee2 & Shopee3",
                "listings": [
                    # grab: LUPA INPUT
                    # shopee1: LUPA INPUT
                    ("shopeefood-2", "WAJIB (1-3)", 8000),
                    ("shopeefood-3", "Opsional (0-3)", 7000),
                ]
            }
        ]
    },
    {
        "name": "Takaran Es & Gula",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["GWK-14", "GWK-16", "GWK-01"], # GWK-01 is NYASAR
        "options": [
            {
                "code": "MOD-G09", "name": "Es Batu Sedikit (Pelit)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Grup modifier tidak terpasang sama sekali di Shopee3",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Opsional (0-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    # shopee3: LUPA INPUT
                ]
            },
            {
                "code": "MOD-G10", "name": "Tanpa Es (Isi Penuh)", "off_price": 2000, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Shopee1 gratis (rugi bahan), Shopee2 mahal Rp 5.000",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 3000),
                    ("shopeefood-1", "Opsional (0-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 5000),
                    # shopee3: LUPA INPUT
                ]
            },
            {
                "code": "MOD-G11", "name": "Gula Aren Cair Ekstra", "off_price": 3000, "off_rule": "Opsional (Min 0, Max 1)",
                "note": "SALAH LINK: Modifier minuman nempel di Penyetan Terong di Grab!",
                "listings": [
                    ("grabfood-1", "Opsional (0-1)", 4000),
                    # shopee1/2/3: Tidak Terpasang
                ]
            }
        ]
    },
    {
        "name": "Bagian Potongan Ayam",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["GWK-02"],
        "options": [
            {
                "code": "MOD-G12", "name": "Dada Mentok (Seret)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Normal / Sinkron 100%",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                ]
            },
            {
                "code": "MOD-G13", "name": "Paha Atas (Juicy)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "LUPA INPUT di Shopee3 (stok paha atas gak bisa dipilih)",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 2000),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 1500),
                    # shopee3: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Alat Makan & Bungkus",
        "is_mandatory": 0,
        "description": "Aturan: Opsional (Min 0, Max 2)",
        "menus": "ALL_MENUS",
        "options": [
            {
                "code": "MOD-G14", "name": "Sendok Plastik Bening", "off_price": 0, "off_rule": "Opsional (Min 0, Max 2)",
                "note": "Harga & max qty berantakan antar saluran",
                "listings": [
                    ("grabfood-1", "Opsional (0-2)", 1000),
                    ("shopeefood-1", "Opsional (0-1)", 0),
                    ("shopeefood-2", "Opsional (0-5)", 500),
                    # shopee3: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Paket Bundling Gwalk",
        "is_mandatory": 1,
        "description": "Aturan: Khusus OFD Bundle",
        "menus": "ALL_BUNDLES",
        "options": [
            {
                "code": "MOD-G15", "name": "Pilih Minuman Bundle", "off_price": 0, "off_rule": "Khusus OFD",
                "note": "BUG: Shopee2 opsional (gak dapet minum), Shopee3 bisa ambil 2",
                "listings": [
                    ("grabfood-1", "Wajib (1-1)", 0),
                    # shopee1: Tidak Ada Bundle
                    ("shopeefood-2", "Opsional (0-1)", 0),
                    ("shopeefood-3", "Wajib (1-2)", 0),
                ]
            }
        ]
    }
]

# Insert Gwalk groups
for g in gwalk_groups:
    c.execute("INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description) VALUES (2, ?, ?, ?)",
              (g["name"], g["is_mandatory"], g["description"]))
    group_id = c.lastrowid

    # Connect menus
    if g["menus"] == "ALL_PENYETAN":
        m_ids = get_penyetan_menu_ids(2)
    elif g["menus"] == "ALL_BUNDLES":
        m_ids = get_bundle_menu_ids(2)
    elif g["menus"] == "ALL_MENUS":
        m_ids = get_all_menu_ids(2)
    else:
        m_ids = [get_menu_id(2, m) for m in g["menus"] if get_menu_id(2, m)]

    for mid in m_ids:
        c.execute("INSERT INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, group_id))

    # Insert options
    for opt in g["options"]:
        c.execute("""
            INSERT INTO modifier_options (modifier_group_id, name, price, status, mod_code, status_note, offline_rule, offline_price)
            VALUES (?, ?, ?, 'ON', ?, ?, ?, ?)
        """, (group_id, opt["name"], opt["off_price"], opt["code"], opt["note"], opt["off_rule"], opt["off_price"]))
        opt_id = c.lastrowid

        for plat, rule, price in opt["listings"]:
            c.execute("""
                INSERT INTO modifier_option_platform_listings (modifier_option_id, platform, status, desired_status, price, custom_name, rule, last_sync_at)
                VALUES (?, ?, 'ON', 'ON', ?, ?, ?, datetime('now'))
            """, (opt_id, plat, price, opt["name"], rule))

# ==============================================================
# SEED SAMBIKEREP (Outlet 1)
# ==============================================================
sambikerep_groups = [
    {
        "name": "Tingkat Kematangan Lele",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-01"],
        "options": [
            {
                "code": "MOD-S01", "name": "Panggang Kering Gosong", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Khusus Sambikerep | Hilang di Shopee3, Opsional di Shopee2",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 0),
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Opsional (0-1)", 0),
                    # shopee3: LUPA INPUT
                    ("shopeefood-4", "Wajib (1-1)", 0),
                ]
            },
            {
                "code": "MOD-S02", "name": "Panggang Setengah Matang", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "LUPA INPUT di Go1 & Shopee3, kena cas Rp 1.000 di Shopee4",
                "listings": [
                    # gofood-1: LUPA INPUT
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Opsional (0-1)", 0),
                    # shopee3: LUPA INPUT
                    ("shopeefood-4", "Wajib (1-1)", 1000),
                ]
            }
        ]
    },
    {
        "name": "Kuah & Isian Bakso",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-03"],
        "options": [
            {
                "code": "MOD-S03", "name": "Kuah Kaldu Sapi Halusinasi", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Grup modifier tidak terpasang di Shopee4",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 0),
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                    # shopee4: LUPA INPUT
                ]
            },
            {
                "code": "MOD-S04", "name": "Tanpa Kuah (Bakso Kering)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "LUPA INPUT di Go1 & Shopee4",
                "listings": [
                    # gofood-1: LUPA INPUT
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                    # shopee4: LUPA INPUT
                ]
            },
            {
                "code": "MOD-S05", "name": "Ekstra Tetelan Lemak Rindu", "off_price": 5000, "off_rule": "Opsional (Min 0, Max 2)",
                "note": "BUG: Di Go1 kecampur masuk grup Wajib (0 rupiah jadi Rp 7.000 wajib)",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 7000),
                    ("gofood-2", "Opsional (0-2)", 6500),
                    ("shopeefood-1", "Opsional (0-2)", 6000),
                    ("shopeefood-2", "Opsional (0-2)", 8000),
                    # shopee3: LUPA INPUT
                    # shopee4: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Bumbu Sate Tanpa Daging",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-06"],
        "options": [
            {
                "code": "MOD-S06", "name": "Bumbu Kacang Kental", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Normal / Sinkron 100% di 6 saluran",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 0),
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                    ("shopeefood-4", "Wajib (1-1)", 0),
                ]
            },
            {
                "code": "MOD-S07", "name": "Bumbu Kecap Pedas Manis", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "LUPA INPUT di Shopee3",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 0),
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    # shopee3: LUPA INPUT
                    ("shopeefood-4", "Wajib (1-1)", 0),
                ]
            }
        ]
    },
    {
        "name": "Bumbu Sate (TYPO GRUP 2)",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-06"],
        "options": [
            {
                "code": "MOD-S08", "name": "Bumbu Kacang + Kecap Mix", "off_price": 1000, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Owner bikin grup baru terpisah khusus Go2 & Shopee2",
                "listings": [
                    # go1: LUPA INPUT
                    ("gofood-2", "Opsional (0-1)", 2000),
                    # shopee1: LUPA INPUT
                    ("shopeefood-2", "Opsional (0-1)", 3000),
                    # shopee3: LUPA INPUT
                    # shopee4: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Level Pedas Batin",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-02"],
        "options": [
            {
                "code": "MOD-S09", "name": "Level 0 (Cupu)", "off_price": 0, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Normal / Sinkron 100%",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 0),
                    ("gofood-2", "Wajib (1-1)", 0),
                    ("shopeefood-1", "Wajib (1-1)", 0),
                    ("shopeefood-2", "Wajib (1-1)", 0),
                    ("shopeefood-3", "Wajib (1-1)", 0),
                    ("shopeefood-4", "Wajib (1-1)", 0),
                ]
            },
            {
                "code": "MOD-S10", "name": "Level 10 (Panggil Damkar)", "off_price": 2000, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Harga beda di tiap akun & hilang di Shopee3",
                "listings": [
                    ("gofood-1", "Wajib (1-1)", 3000),
                    ("gofood-2", "Wajib (1-1)", 5000),
                    ("shopeefood-1", "Wajib (1-1)", 2500),
                    ("shopeefood-2", "Wajib (1-1)", 6000),
                    # shopee3: LUPA INPUT
                    ("shopeefood-4", "Wajib (1-1)", 4000),
                ]
            }
        ]
    },
    {
        "name": "Topping Mie Kuah Kering",
        "is_mandatory": 0,
        "description": "Aturan: Opsional (Min 0, Max 3)",
        "menus": ["SBK-08"],
        "options": [
            {
                "code": "MOD-S11", "name": "Telur Ceplok Setengah Sadar", "off_price": 5000, "off_rule": "Opsional (Min 0, Max 3)",
                "note": "FATAL: Shopee2 jadi WAJIB, Shopee4 lupa input",
                "listings": [
                    ("gofood-1", "Opsional (0-3)", 6000),
                    ("gofood-2", "Opsional (0-3)", 7000),
                    ("shopeefood-1", "Opsional (0-3)", 6000),
                    ("shopeefood-2", "WAJIB (1-3)", 8000),
                    ("shopeefood-3", "Opsional (0-1)", 5000),
                    # shopee4: LUPA INPUT
                ]
            },
            {
                "code": "MOD-S12", "name": "Kornet Sapi Kenangan", "off_price": 6000, "off_rule": "Opsional (Min 0, Max 3)",
                "note": "Hanya ada di Go2, Shopee1, Shopee2",
                "listings": [
                    # go1: LUPA INPUT
                    ("gofood-2", "Opsional (0-3)", 8000),
                    ("shopeefood-1", "Opsional (0-3)", 7500),
                    ("shopeefood-2", "WAJIB (1-3)", 9000),
                    # shopee3: LUPA INPUT
                    # shopee4: LUPA INPUT
                ]
            }
        ]
    },
    {
        "name": "Topping Roti Bakar Estetik",
        "is_mandatory": 0,
        "description": "Aturan: Opsional (Min 0, Max 2)",
        "menus": ["SBK-19", "SBK-01"], # SBK-01 is NYASAR on Shopee2
        "options": [
            {
                "code": "MOD-S13", "name": "Keju Parut Melimpah", "off_price": 4000, "off_rule": "Opsional (Min 0, Max 2)",
                "note": "Lengkap di semua saluran tapi harga beda-beda",
                "listings": [
                    ("gofood-1", "Opsional (0-2)", 5000),
                    ("gofood-2", "Opsional (0-2)", 6000),
                    ("shopeefood-1", "Opsional (0-2)", 5000),
                    ("shopeefood-2", "Opsional (0-2)", 7000),
                    ("shopeefood-3", "Opsional (0-2)", 5000),
                    ("shopeefood-4", "Opsional (0-2)", 5500),
                ]
            },
            {
                "code": "MOD-S14", "name": "Cokelat Lumer (NYASAR)", "off_price": 4000, "off_rule": "Opsional (Min 0, Max 2)",
                "note": "SALAH LINK: Topping cokelat roti bakar nempel di Lele Panggang Shopee2!",
                "listings": [
                    # go1/2, shopee1, 3, 4: Tidak Terpasang
                    ("shopeefood-2", "Opsional (0-2)", 6000),
                ]
            }
        ]
    },
    {
        "name": "Suhu & Es Minuman",
        "is_mandatory": 1,
        "description": "Aturan: Wajib (Min 1, Max 1)",
        "menus": ["SBK-14", "SBK-16"],
        "options": [
            {
                "code": "MOD-S15", "name": "Tanpa Es (Isi Penuh)", "off_price": 2000, "off_rule": "Wajib (Min 1, Max 1)",
                "note": "Shopee2 gratis & opsional; Go1 & Shopee3 tidak ada grup ini",
                "listings": [
                    # go1: LUPA INPUT
                    ("gofood-2", "Wajib (1-1)", 3000),
                    ("shopeefood-1", "Wajib (1-1)", 2500),
                    ("shopeefood-2", "Opsional (0-1)", 0),
                    # shopee3: LUPA INPUT
                    ("shopeefood-4", "Wajib (1-1)", 4000),
                ]
            }
        ]
    },
    {
        "name": "Pilihan Bundle Sambikerep",
        "is_mandatory": 1,
        "description": "Aturan: Khusus OFD Bundle",
        "menus": "ALL_BUNDLES",
        "options": [
            {
                "code": "MOD-S16", "name": "Pilih Sambal / Minum Bundle", "off_price": 0, "off_rule": "Khusus OFD",
                "note": "Go2 wajib pilih 1, Shopee2 opsional & bisa pilih 2",
                "listings": [
                    # go1: Tidak Ada Bundle
                    ("gofood-2", "Wajib (1-1)", 0),
                    # shopee1: Tidak Ada Bundle
                    ("shopeefood-2", "Opsional (0-2)", 0),
                    # shopee3, 4: Tidak Ada Bundle
                ]
            }
        ]
    }
]

# Insert Sambikerep groups
for g in sambikerep_groups:
    c.execute("INSERT INTO modifier_groups (outlet_id, name, is_mandatory, description) VALUES (1, ?, ?, ?)",
              (g["name"], g["is_mandatory"], g["description"]))
    group_id = c.lastrowid

    # Connect menus
    if g["menus"] == "ALL_PENYETAN":
        m_ids = get_penyetan_menu_ids(1)
    elif g["menus"] == "ALL_BUNDLES":
        m_ids = get_bundle_menu_ids(1)
    elif g["menus"] == "ALL_MENUS":
        m_ids = get_all_menu_ids(1)
    else:
        m_ids = [get_menu_id(1, m) for m in g["menus"] if get_menu_id(1, m)]

    for mid in m_ids:
        c.execute("INSERT INTO menu_modifier_relations (menu_item_id, modifier_group_id) VALUES (?, ?)", (mid, group_id))

    # Insert options
    for opt in g["options"]:
        c.execute("""
            INSERT INTO modifier_options (modifier_group_id, name, price, status, mod_code, status_note, offline_rule, offline_price)
            VALUES (?, ?, ?, 'ON', ?, ?, ?, ?)
        """, (group_id, opt["name"], opt["off_price"], opt["code"], opt["note"], opt["off_rule"], opt["off_price"]))
        opt_id = c.lastrowid

        for plat, rule, price in opt["listings"]:
            c.execute("""
                INSERT INTO modifier_option_platform_listings (modifier_option_id, platform, status, desired_status, price, custom_name, rule, last_sync_at)
                VALUES (?, ?, 'ON', 'ON', ?, ?, ?, datetime('now'))
            """, (opt_id, plat, price, opt["name"], rule))

conn.commit()

c.execute("SELECT outlet_id, COUNT(*) FROM modifier_groups GROUP BY outlet_id")
print("Modifier groups per outlet:", c.fetchall())

c.execute("SELECT mg.outlet_id, COUNT(mo.id) FROM modifier_options mo JOIN modifier_groups mg ON mo.modifier_group_id=mg.id GROUP BY mg.outlet_id")
print("Modifier options per outlet:", c.fetchall())

conn.close()
print("Successfully seeded Gwalk and Sambikerep modifiers audit data!")
