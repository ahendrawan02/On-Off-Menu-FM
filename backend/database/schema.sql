-- FoodMaster Database Schema (SQLite)
-- Version 2.0 Compliant

PRAGMA foreign_keys = ON;

-- Outlets Table
CREATE TABLE IF NOT EXISTS outlets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    city TEXT NOT NULL,
    address TEXT,
    phone TEXT,
    manager_name TEXT,
    is_active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Platforms Table
CREATE TABLE IF NOT EXISTS platforms (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    is_connected INTEGER DEFAULT 1
);

-- Menu Items Table
CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    outlet_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price_offline INTEGER DEFAULT 0,
    price_online INTEGER DEFAULT 0,
    aggregate_status TEXT DEFAULT 'ON', -- ON, OFF, PARTIAL
    off_reason TEXT,
    off_duration_minutes INTEGER DEFAULT 0,
    reminder_hours INTEGER DEFAULT 1,
    image_url TEXT,
    last_sync_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (outlet_id) REFERENCES outlets(id) ON DELETE CASCADE
);

-- Menu Platform Listings Table
CREATE TABLE IF NOT EXISTS menu_platform_listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    menu_item_id INTEGER NOT NULL,
    platform TEXT NOT NULL,
    custom_name TEXT,
    status TEXT NOT NULL DEFAULT 'ON', -- ON, OFF
    desired_status TEXT,
    price INTEGER DEFAULT 0,
    last_sync_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    error_detail TEXT,
    availability_schedule TEXT,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
    FOREIGN KEY (platform) REFERENCES platforms(code) ON DELETE CASCADE,
    UNIQUE(menu_item_id, platform)
);

-- Modifier Groups Table
CREATE TABLE IF NOT EXISTS modifier_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    outlet_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    is_mandatory INTEGER DEFAULT 0, -- 1 = Wajib Dipilih (Mandatory), 0 = Opsional
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (outlet_id) REFERENCES outlets(id) ON DELETE CASCADE
);

-- Modifier Options Table
CREATE TABLE IF NOT EXISTS modifier_options (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    modifier_group_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    price INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ON', -- ON, OFF, UNKNOWN
    off_reason TEXT,
    last_sync_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (modifier_group_id) REFERENCES modifier_groups(id) ON DELETE CASCADE
);

-- Relation: Menu Items and Modifier Groups (Shared Modifier)
CREATE TABLE IF NOT EXISTS menu_modifier_relations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    menu_item_id INTEGER NOT NULL,
    modifier_group_id INTEGER NOT NULL,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
    FOREIGN KEY (modifier_group_id) REFERENCES modifier_groups(id) ON DELETE CASCADE,
    UNIQUE(menu_item_id, modifier_group_id)
);

-- Staff Users Table
CREATE TABLE IF NOT EXISTS staff_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL, -- Owner, Store Manager, Supervisor, Cashier
    phone TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active', -- active, revoked
    avatar_url TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Staff Outlet Assignments Table
CREATE TABLE IF NOT EXISTS staff_outlet_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER NOT NULL,
    outlet_id INTEGER NOT NULL,
    platforms TEXT DEFAULT 'gofood,grabfood,shopeefood',
    can_toggle_menu INTEGER DEFAULT 1,
    can_toggle_modifier INTEGER DEFAULT 1,
    assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES staff_users(id) ON DELETE CASCADE,
    FOREIGN KEY (outlet_id) REFERENCES outlets(id) ON DELETE CASCADE,
    UNIQUE(staff_id, outlet_id)
);

-- Audit Logs Table (PRD 14.1)
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    outlet_name TEXT NOT NULL,
    platform TEXT NOT NULL,
    item_name TEXT NOT NULL,
    item_type TEXT NOT NULL, -- Menu / Modifier
    status_before TEXT,
    status_requested TEXT,
    status_actual TEXT NOT NULL,
    actor_name TEXT NOT NULL,
    actor_type TEXT NOT NULL, -- Owner, Staff, FoodMaster System Bot, Platform Langsung
    action_type TEXT NOT NULL, -- Toggle Single, Bulk Action, Auto-Schedule, Platform Sync, Access Revoked
    result TEXT NOT NULL, -- Berhasil, Gagal, Sebagian Berhasil, Belum Terverifikasi
    reason TEXT,
    reminder_note TEXT
);

-- Mobile Offline Pricing Sessions (Matching Reference Screens 1-5)
CREATE TABLE IF NOT EXISTS offline_price_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_token TEXT UNIQUE NOT NULL,
    outlet_name TEXT NOT NULL DEFAULT 'Resto Padang Sederhana Fatmawati',
    outlet_branch TEXT NOT NULL DEFAULT 'Fatmawati',
    status TEXT NOT NULL DEFAULT 'active', -- active, completed, locked, expired
    total_items INTEGER DEFAULT 120,
    completed_items INTEGER DEFAULT 42,
    gofood_count INTEGER DEFAULT 45,
    grabfood_count INTEGER DEFAULT 40,
    shopeefood_count INTEGER DEFAULT 35,
    estimated_minutes INTEGER DEFAULT 15,
    submitted_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Offline Price Items (Rows in Screen 2)
CREATE TABLE IF NOT EXISTS offline_price_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    branch TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'gofood', -- gofood, grabfood, shopeefood
    price_online INTEGER NOT NULL,
    price_offline INTEGER,
    is_auto INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending', -- pending, completed
    recommendations_json TEXT, -- JSON array of price recommendations
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES offline_price_sessions(id) ON DELETE CASCADE
);

-- WhatsApp & System Notifications Log
CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipient_phone TEXT NOT NULL,
    recipient_name TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT DEFAULT 'whatsapp',
    status TEXT DEFAULT 'sent',
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Settings Table
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT
);
