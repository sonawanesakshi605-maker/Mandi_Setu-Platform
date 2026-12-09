import bcrypt from 'bcryptjs';

export function seedDatabase(db) {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existingUsers.count > 0) return;

  const passwordHash = bcrypt.hashSync('Mandi@123', 10);

  // 1. Users (Farmer, Verified Buyer, Unverified Buyer, FPO Lead, Admin)
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, phone, password_hash, role, language, state, district, village_or_city, is_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const farmerId = insertUser.run(
    'Ramesh Patil', 'farmer@mandisetu.in', '9823000001', passwordHash, 'farmer', 'mr',
    'Maharashtra', 'Nashik', 'Lasalgaon', 1
  ).lastInsertRowid;

  const farmer2Id = insertUser.run(
    'Suresh Deshmukh', 'suresh@mandisetu.in', '9823000002', passwordHash, 'farmer', 'hi',
    'Maharashtra', 'Pune', 'Baramati', 1
  ).lastInsertRowid;

  const verifiedBuyerId = insertUser.run(
    'Sahyadri Agro Exports', 'buyer@mandisetu.in', '9823000003', passwordHash, 'buyer', 'en',
    'Maharashtra', 'Mumbai', 'Vashi APMC', 1
  ).lastInsertRowid;

  const unverifiedBuyerId = insertUser.run(
    'Deccan Grain Traders', 'newbuyer@mandisetu.in', '9823000004', passwordHash, 'buyer', 'en',
    'Maharashtra', 'Nagpur', 'Kalamna', 0
  ).lastInsertRowid;

  const fpoLeadId = insertUser.run(
    'Krishi Vikas FPO Lead', 'fpo@mandisetu.in', '9823000005', passwordHash, 'fpo', 'mr',
    'Maharashtra', 'Nashik', 'Niphad', 1
  ).lastInsertRowid;

  const adminId = insertUser.run(
    'MandiSetu Admin', 'admin@mandisetu.in', '9823000000', passwordHash, 'admin', 'en',
    'Maharashtra', 'Pune', 'Pune', 1
  ).lastInsertRowid;

  // Farmer Profiles
  db.prepare(`
    INSERT INTO farmer_profiles (user_id, land_area_acres, primary_crops, preferred_mandi, kyc_status)
    VALUES (?, ?, ?, ?, ?), (?, ?, ?, ?, ?)
  `).run(
    farmerId, 6.5, 'Onion, Soybean, Wheat', 'Lasalgaon APMC', 'approved',
    farmer2Id, 4.0, 'Tomato, Onion, Tur Dal', 'Pune APMC', 'approved'
  );

  // Buyer Profiles (Clearly distinguish verified vs unverified)
  db.prepare(`
    INSERT INTO buyer_profiles (user_id, company_name, business_type, gst_number, apmc_license, commodities_interested, operating_districts, verification_status, rating)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    verifiedBuyerId, 'Sahyadri Agro Exports Pvt Ltd', 'Exporter & Bulk Processor', '27AABCS1429B1Z5', 'APMC-MH-2024-881', 'Onion, Soybean, Wheat', 'Nashik, Pune, Mumbai', 'verified', 4.8,
    unverifiedBuyerId, 'Deccan Grain Traders (Sample Unverified)', 'Regional Trader', '27AABCD9999B1Z1', 'PENDING', 'Soybean, Tur Dal, Cotton', 'Nagpur, Amravati', 'unverified', 3.9
  );

  // Verification Records
  db.prepare(`
    INSERT INTO verification_records (target_user_id, reviewer_user_id, entity_type, status, remarks)
    VALUES (?, ?, 'buyer', 'verified', 'APMC license and GST verified (Demo record)'),
           (?, NULL, 'buyer', 'pending', 'Awaiting APMC license review')
  `).run(verifiedBuyerId, adminId, unverifiedBuyerId);

  // 2. Commodities
  const insertCommodity = db.prepare(`
    INSERT INTO commodities (name, name_hi, name_mr, category, unit, default_variety)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const commOnion = insertCommodity.run('Onion', 'प्याज', 'कांदा', 'Vegetables', 'Quintal', 'Red').lastInsertRowid;
  const commTomato = insertCommodity.run('Tomato', 'टमाटर', 'टोमॅटो', 'Vegetables', 'Quintal', 'Hybrid').lastInsertRowid;
  const commSoybean = insertCommodity.run('Soybean', 'सोयाबीन', 'सोयाबीन', 'Oilseeds', 'Quintal', 'Yellow').lastInsertRowid;
  const commWheat = insertCommodity.run('Wheat', 'गेहूं', 'गहू', 'Cereals', 'Quintal', 'Lokwan').lastInsertRowid;
  const commTur = insertCommodity.run('Tur Dal (Arhar)', 'अरहर (तूर)', 'तूर', 'Pulses', 'Quintal', 'Red').lastInsertRowid;
  const commCotton = insertCommodity.run('Cotton', 'कपास', 'कापूस', 'Fibre', 'Quintal', 'H-4').lastInsertRowid;
  const commPotato = insertCommodity.run('Potato', 'आलू', 'बटाटा', 'Vegetables', 'Quintal', 'Jyoti').lastInsertRowid;
  const commMaize = insertCommodity.run('Maize', 'मक्का', 'मका', 'Cereals', 'Quintal', 'Yellow').lastInsertRowid;
  const commRice = insertCommodity.run('Rice', 'चावल', 'तांदूळ', 'Cereals', 'Quintal', 'Basmati').lastInsertRowid;
  const commGram = insertCommodity.run('Gram', 'चना', 'हरभरा', 'Pulses', 'Quintal', 'Desi').lastInsertRowid;

  // 3. Markets
  const insertMarket = db.prepare(`
    INSERT INTO markets (name, state, district, apmc_code, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const mLasalgaon = insertMarket.run('Lasalgaon APMC', 'Maharashtra', 'Nashik', 'MH-NSK-01', 20.145, 74.239).lastInsertRowid;
  const mNashik = insertMarket.run('Nashik APMC', 'Maharashtra', 'Nashik', 'MH-NSK-02', 20.006, 73.790).lastInsertRowid;
  const mPune = insertMarket.run('Pune Market Yard', 'Maharashtra', 'Pune', 'MH-PUN-01', 18.489, 73.868).lastInsertRowid;
  const mVashi = insertMarket.run('Mumbai Vashi APMC', 'Maharashtra', 'Thane', 'MH-MUM-01', 19.076, 73.012).lastInsertRowid;
  const mNagpur = insertMarket.run('Nagpur Kalamna APMC', 'Maharashtra', 'Nagpur', 'MH-NGP-01', 21.158, 79.139).lastInsertRowid;
  const mIndore = insertMarket.run('Indore Mandi', 'Madhya Pradesh', 'Indore', 'MP-IND-01', 22.719, 75.857).lastInsertRowid;

  // 4. Market Prices (Clearly labelled Demo data)
  const today = new Date().toISOString().slice(0, 10);
  const insertPrice = db.prepare(`
    INSERT INTO market_prices (commodity_id, market_id, variety, grade, min_price, max_price, modal_price, unit, currency, source, data_mode, price_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Quintal', 'INR', 'AGMARKNET (Demo)', 'demo', ?)
  `);

  const priceRows = [
    [commOnion, mLasalgaon, 'Red', 'A', 2150, 2780, 2520],
    [commOnion, mNashik, 'Red', 'A', 2050, 2650, 2380],
    [commOnion, mPune, 'Red', 'A', 2300, 2950, 2680],
    [commOnion, mVashi, 'Red', 'A', 2500, 3200, 2890],
    [commOnion, mIndore, 'Red', 'B', 1850, 2350, 2120],
    [commTomato, mPune, 'Hybrid', 'A', 1400, 2100, 1780],
    [commTomato, mNashik, 'Hybrid', 'A', 1350, 1950, 1650],
    [commTomato, mVashi, 'Hybrid', 'A', 1750, 2450, 2150],
    [commSoybean, mNagpur, 'Yellow', 'A', 4350, 4780, 4580],
    [commSoybean, mIndore, 'Yellow', 'A', 4420, 4890, 4690],
    [commSoybean, mLasalgaon, 'Yellow', 'A', 4280, 4680, 4490],
    [commWheat, mPune, 'Lokwan', 'A', 2580, 3050, 2820],
    [commWheat, mIndore, 'Sharbati', 'A', 2750, 3350, 3050],
    [commTur, mNagpur, 'Red', 'A', 8900, 9650, 9320],
    [commCotton, mNagpur, 'H-4', 'A', 6850, 7420, 7150],
    [commPotato, mPune, 'Jyoti', 'A', 1650, 2150, 1920],
    [commPotato, mIndore, 'Chipsona', 'A', 1580, 2050, 1840],
    [commMaize, mNashik, 'Yellow', 'A', 2050, 2380, 2210],
    [commRice, mNagpur, 'Sona Masoori', 'A', 3200, 3950, 3580],
    [commGram, mIndore, 'Desi', 'A', 5400, 6150, 5820]
  ];

  for (const [cid, mid, variety, grade, minP, maxP, modalP] of priceRows) {
    insertPrice.run(cid, mid, variety, grade, minP, maxP, modalP, today);
  }

  // 5. Historical Price Trends (14 days)
  const insertHist = db.prepare(`
    INSERT INTO price_history (commodity_id, market_id, modal_price, min_price, max_price, price_date, source, data_mode)
    VALUES (?, ?, ?, ?, ?, ?, 'AGMARKNET (Demo)', 'demo')
  `);
  const trendSeeds = [
    [commOnion, mLasalgaon, 2520],
    [commOnion, mVashi, 2890],
    [commOnion, mPune, 2680],
    [commSoybean, mNagpur, 4580],
    [commSoybean, mIndore, 4690],
    [commWheat, mPune, 2820],
    [commTomato, mPune, 1780],
    [commTur, mNagpur, 9320],
    [commCotton, mNagpur, 7150]
  ];
  for (const [cid, mid, base] of trendSeeds) {
    for (let d = 13; d >= 0; d--) {
      const dt = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
      const wave = Math.round(Math.sin(d * 0.6) * 110 + (13 - d) * 8);
      const modal = Math.max(800, base - 90 + wave);
      insertHist.run(cid, mid, modal, modal - 220, modal + 240, dt);
    }
  }

  // 6. FPO Groups & Members
  const fpo1Id = db.prepare(`
    INSERT INTO fpo_groups (name, registration_number, state, district, lead_user_id, focus_commodities, description, target_quantity_quintal, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(
    'Sahyadri Onion & Grain Collective FPO', 'FPO-MH-NSK-2024-101', 'Maharashtra', 'Nashik', fpoLeadId,
    'Onion, Soybean, Wheat', 'Collective bargaining & direct APMC/exporter dispatch for Nashik farmers.', 250
  ).lastInsertRowid;

  const fpo2Id = db.prepare(`
    INSERT INTO fpo_groups (name, registration_number, state, district, lead_user_id, focus_commodities, description, target_quantity_quintal, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(
    'Baramati Vegetable Growers FPO', 'FPO-MH-PUN-2024-204', 'Maharashtra', 'Pune', farmer2Id,
    'Tomato, Onion, Tur Dal', 'Cold-chain & direct retail linkage for Pune district farmers.', 180
  ).lastInsertRowid;

  db.prepare(`
    INSERT INTO fpo_members (fpo_id, user_id, role_in_fpo, contributed_commodity, contributed_quantity_quintal, quality_grade)
    VALUES (?, ?, 'leader', 'Onion', 65, 'Grade A'),
           (?, ?, 'member', 'Onion', 45, 'Grade A'),
           (?, ?, 'leader', 'Tomato', 40, 'Grade A')
  `).run(fpo1Id, fpoLeadId, fpo1Id, farmerId, fpo2Id, farmer2Id);

  // 7. Produce Listings
  db.prepare(`
    INSERT INTO produce_listings (seller_user_id, fpo_id, commodity_id, variety, grade, quantity_quintal, expected_price_per_quintal, location, harvest_date, status)
    VALUES (?, ?, ?, 'Red', 'A', 45, 2600, 'Lasalgaon, Nashik', ?, 'open'),
           (?, ?, ?, 'Red', 'A', 110, 2750, 'Niphad, Nashik (FPO Bulk)', ?, 'open')
  `).run(farmerId, null, commOnion, today, fpoLeadId, fpo1Id, commOnion, today);

  // 8. Selling Request + Buyer Offer + Order (Sample workflow)
  const srId = db.prepare(`
    INSERT INTO selling_requests (farmer_user_id, fpo_id, commodity_id, target_market_id, buyer_user_id, quantity_quintal, grade, asking_price, is_collective, notes, status)
    VALUES (?, NULL, ?, ?, ?, 40, 'A', 2650, 0, 'Sorted & graded Red Onion ready for pickup', 'negotiation_started')
  `).run(farmerId, commOnion, mVashi, verifiedBuyerId).lastInsertRowid;

  db.prepare(`
    INSERT INTO buyer_offers (selling_request_id, buyer_user_id, offer_price_per_quintal, quantity_quintal, message, status)
    VALUES (?, ?, 2620, 40, 'We can arrange transport from Lasalgaon within 48 hours.', 'negotiating')
  `).run(srId, verifiedBuyerId);

  const stageHistory = JSON.stringify([
    { stage: 'selling_request_created', timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), note: 'Farmer created selling request for 40 Quintal Onion' },
    { stage: 'buyer_interest_received', timestamp: new Date(Date.now() - 86400000).toISOString(), note: 'Sahyadri Agro Exports expressed interest' },
    { stage: 'negotiation_started', timestamp: new Date(Date.now() - 43200000).toISOString(), note: 'Offer of INR 2,620/qtl under negotiation' }
  ]);

  const orderId = db.prepare(`
    INSERT INTO orders (selling_request_id, buyer_user_id, seller_user_id, commodity_name, quantity_quintal, agreed_price_per_quintal, total_amount, current_stage, stage_history)
    VALUES (?, ?, ?, 'Onion (Red)', 40, 2620, 104800, 'negotiation_started', ?)
  `).run(srId, verifiedBuyerId, farmerId, stageHistory).lastInsertRowid;

  db.prepare(`
    INSERT INTO transactions (order_id, payer_user_id, payee_user_id, amount, payment_mode, reference_number, status)
    VALUES (?, ?, ?, 104800, 'eNAM / Bank Transfer', 'MS-TXN-2026-0001', 'pending')
  `).run(orderId, verifiedBuyerId, farmerId);

  // 9. Notifications
  db.prepare(`
    INSERT INTO notifications (user_id, title, message, type)
    VALUES (?, 'New Buyer Offer Received', 'Sahyadri Agro Exports offered ₹2,620/qtl for your 40 Quintal Onion request.', 'offer'),
           (?, 'FPO Collective Update', 'Sahyadri Onion & Grain Collective FPO reached 110/250 Quintals.', 'fpo'),
           (?, 'New Buyer Verification Pending', 'Deccan Grain Traders has requested buyer verification.', 'verification')
  `).run(farmerId, farmerId, adminId);

  // 10. Reported Issue (Sample for Admin)
  db.prepare(`
    INSERT INTO reported_issues (reporter_user_id, subject, description, status)
    VALUES (?, 'Transport rate clarification', 'Requesting district-level benchmark transport cost guide for Nashik to Vashi.', 'open')
  `).run(farmerId);
}
