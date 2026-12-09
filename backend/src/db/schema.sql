PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('farmer', 'buyer', 'fpo', 'admin')),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'mr')),
  state TEXT,
  district TEXT,
  village_or_city TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0,
  otp_code TEXT,
  otp_expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  land_area_acres REAL DEFAULT 0,
  primary_crops TEXT DEFAULT '',
  preferred_mandi TEXT DEFAULT '',
  kyc_status TEXT NOT NULL DEFAULT 'pending' CHECK (kyc_status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS buyer_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  business_type TEXT NOT NULL DEFAULT 'Wholesaler',
  gst_number TEXT,
  apmc_license TEXT,
  commodities_interested TEXT DEFAULT '',
  operating_districts TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  rating REAL DEFAULT 4.2,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fpo_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  registration_number TEXT UNIQUE,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  lead_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  focus_commodities TEXT NOT NULL,
  description TEXT,
  target_quantity_quintal REAL NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'selling', 'completed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fpo_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fpo_id INTEGER NOT NULL REFERENCES fpo_groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_in_fpo TEXT NOT NULL DEFAULT 'member' CHECK (role_in_fpo IN ('leader', 'member')),
  contributed_commodity TEXT,
  contributed_quantity_quintal REAL NOT NULL DEFAULT 0,
  quality_grade TEXT DEFAULT 'Grade A',
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(fpo_id, user_id)
);

CREATE TABLE IF NOT EXISTS commodities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  name_hi TEXT,
  name_mr TEXT,
  category TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Quintal',
  default_variety TEXT
);

CREATE TABLE IF NOT EXISTS markets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  apmc_code TEXT,
  latitude REAL,
  longitude REAL
);

CREATE TABLE IF NOT EXISTS market_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  market_id INTEGER NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  variety TEXT NOT NULL DEFAULT 'FAQ',
  grade TEXT NOT NULL DEFAULT 'A',
  min_price REAL NOT NULL,
  max_price REAL NOT NULL,
  modal_price REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Quintal',
  currency TEXT NOT NULL DEFAULT 'INR',
  source TEXT NOT NULL DEFAULT 'AGMARKNET (Demo)',
  data_mode TEXT NOT NULL DEFAULT 'demo' CHECK (data_mode IN ('live', 'demo')),
  price_date TEXT NOT NULL,
  last_updated TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS price_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  market_id INTEGER NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
  modal_price REAL NOT NULL,
  min_price REAL NOT NULL,
  max_price REAL NOT NULL,
  price_date TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'AGMARKNET (Demo)',
  data_mode TEXT NOT NULL DEFAULT 'demo' CHECK (data_mode IN ('live', 'demo'))
);

CREATE TABLE IF NOT EXISTS produce_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fpo_id INTEGER REFERENCES fpo_groups(id) ON DELETE SET NULL,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id),
  variety TEXT DEFAULT 'FAQ',
  grade TEXT NOT NULL DEFAULT 'A',
  quantity_quintal REAL NOT NULL CHECK (quantity_quintal > 0),
  expected_price_per_quintal REAL NOT NULL CHECK (expected_price_per_quintal > 0),
  location TEXT NOT NULL,
  harvest_date TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_negotiation', 'sold', 'closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS selling_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fpo_id INTEGER REFERENCES fpo_groups(id) ON DELETE SET NULL,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id),
  target_market_id INTEGER REFERENCES markets(id),
  buyer_user_id INTEGER REFERENCES users(id),
  quantity_quintal REAL NOT NULL CHECK (quantity_quintal > 0),
  grade TEXT NOT NULL DEFAULT 'A',
  asking_price REAL NOT NULL CHECK (asking_price > 0),
  is_collective INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'selling_request_created',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS buyer_offers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  selling_request_id INTEGER NOT NULL REFERENCES selling_requests(id) ON DELETE CASCADE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_price_per_quintal REAL NOT NULL CHECK (offer_price_per_quintal > 0),
  quantity_quintal REAL NOT NULL CHECK (quantity_quintal > 0),
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'negotiating', 'accepted', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  selling_request_id INTEGER NOT NULL REFERENCES selling_requests(id) ON DELETE CASCADE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id),
  seller_user_id INTEGER NOT NULL REFERENCES users(id),
  fpo_id INTEGER REFERENCES fpo_groups(id),
  commodity_name TEXT NOT NULL,
  quantity_quintal REAL NOT NULL,
  agreed_price_per_quintal REAL NOT NULL,
  total_amount REAL NOT NULL,
  current_stage TEXT NOT NULL DEFAULT 'selling_request_created' CHECK (
    current_stage IN (
      'selling_request_created',
      'buyer_interest_received',
      'negotiation_started',
      'offer_accepted',
      'order_confirmed',
      'produce_dispatch',
      'delivery_confirmation',
      'transaction_completed'
    )
  ),
  stage_history TEXT NOT NULL DEFAULT '[]',
  dispatch_details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payer_user_id INTEGER NOT NULL REFERENCES users(id),
  payee_user_id INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL CHECK (amount >= 0),
  payment_mode TEXT NOT NULL DEFAULT 'eNAM / Bank Transfer',
  reference_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'settled', 'failed')),
  settled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'offer', 'order', 'fpo', 'verification', 'price')),
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS verification_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_user_id INTEGER REFERENCES users(id),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('farmer', 'buyer', 'fpo')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'verified', 'rejected')),
  remarks TEXT,
  reviewed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reported_issues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_market_prices_lookup ON market_prices(commodity_id, market_id, price_date);
CREATE INDEX IF NOT EXISTS idx_price_history_lookup ON price_history(commodity_id, market_id, price_date);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
