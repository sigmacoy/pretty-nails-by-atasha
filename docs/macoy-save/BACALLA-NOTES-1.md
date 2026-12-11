# No admin, Super Summarized

1. What are your transactions?
```text
1. addStampCore() — The Stamp Engine. Handles stamp awarding for SERVICE, AMOUNT, QR_SCAN, 
   QR_SCAN_STAFF, and MANUAL_STAFF entry points.
   Handles duplicate prevention via existsByBookingId().
   Calculates 1 or 2 stamps based on the ₱1,000 threshold (>100000 centavos):
   - 1 stamp + SERVICE enum source for bookings ≤ ₱1,000.
   - 2 stamps + AMOUNT enum source for bookings > ₱1,000.
   - Manual stamps always award 1 stamp with SERVICE enum source.
   Updates lastStampAt, extends expiry by 12 months, recalculates tier, and creates an audit stamp record.
   Note: QR_SCAN, QR_SCAN_STAFF, and MANUAL_STAFF are logical entry-point sources, 
   not separate database enum values. The source parameter is currently not used 
   to determine the saved enum source.
   Returns StampResponse with success, stampCount, and optional requiredStamps.

2. addStampOnBookingCompletion() — Called when booking marked COMPLETED.
   Entry point 1: delegates to addStampCore(userId, bookingId, "SERVICE", false).

3. addStampViaQr() — Customer scans QR after appointment.
   Entry point 2: parses QR → bookingId, verifies booking exists, belongs to customer,
   status COMPLETED. Delegates to addStampCore(userId, bookingId, "QR_SCAN", false).

4. addStampViaQrByBookingId() — Staff scans booking QR (no customer login).
   Entry point 3: parses QR → bookingId, verifies booking exists and COMPLETED,
   extracts userId from booking. Delegates to addStampCore(userId, bookingId, "QR_SCAN_STAFF", true).

5. addStampAfterScan() — Staff manually adds a stamp after scanning a loyalty card QR.
   Entry point 4: looks up loyaltyCard by cardId, gets userId, and creates a unique 
   manualBookingId using UUID ("MANUAL:" + UUID.randomUUID()).
   Delegates to addStampCore(userId, manualBookingId, "MANUAL_STAFF", true).

6. redeemRewardStamps() — Handles loyalty reward deduction during booking confirmation.
   Finds the customer's loyalty card and obtains the configured rewardThreshold (default 9).
   Subtracts the threshold from the current stamp count, clamping the result at zero.
   Recalculates the customer's tier and creates a negative audit stamp with source=REWARD_REDEMPTION.
   Prevents duplicate redemption for the same booking. No return value.
   Note: The audit record uses the full negative rewardThreshold, even when the customer's actual remaining balance is lower.

7. adminLoyaltyAction() — Admin panel bulk action: ADD_STAMP, REMOVE_STAMP, RESET, EXTEND.
   Finds card and user. Applies action-specific expiry logic:
   - ADD: increments count, updates lastStampAt, rolls expiry 12 months.
   - REMOVE: decrements (min 0), updates lastStampAt if stamps remain, rolls expiry 12 months.
   - RESET: sets stamps to 0, clears lastStampAt, sets expiry to 1 year from now.
   - EXTEND: adds months to existing expiry (or now if expired), default 12 months.
   Recalculates tier, saves. Returns updated card + message.

8. updateLoyaltyTiers() — Admin updates tier config (Bronze/Silver/Gold thresholds, rewards, colors).
   Serializes new config to JSON, saves to settings table.
   Loads ALL loyalty cards, recalculates each card's tier from current stamp count.
   Batch saves all cards. Returns new tier config.
```

2. What are your features?
```text
1. Digital stamp card view & balance — getLoyaltyCard() returns everything the
customer sees: stamp count, tier badge, QR code image, card expiry, last visit date,
next reward name, and how many more stamps needed.

2. Personal QR code presentation — generateQrCode() creates a base64-encoded PNG
placeholder containing LOYALTY_CARD:<cardId>. The frontend renders this as an image.
Customer shows this to staff for scanning. Returned inside getLoyaltyCard().

3. Reward progress tracking — calculateTier() maps stamp count to tier.
getLoyaltyCard() adds nextReward (e.g., "Free Gel Manicure") and stampsToNextReward
(e.g., "3 more stamps"). Frontend shows progress bar and tier ladder.

4. Voucher redemption — INTERNAL SERVICE METHOD. No customer-facing redemption endpoint in LoyaltyController.
   redeemRewardStamps() handles reward deduction during booking confirmation.
   Uses the configured rewardThreshold (default 9), clamps the stamp balance at zero, 
   creates a negative audit record, and recalculates the customer's tier.

5. Stamp/reward history — getStampHistory() returns the customer's recorded loyalty stamp events in descending earnedAt order.
   Each entry includes the date, booking reference, stamp amount, and saved enum source (SERVICE, AMOUNT, or REWARD_REDEMPTION).
   QR and manual stamp entry points are recorded using SERVICE or AMOUNT, not separate QR/manual source types.
   Expiration and admin adjustments are not recorded as separate history events by the current implementation.
```

3. What are your CRUD and NON-CRUD classification?
```text
LoyaltyService

=== READ ===
1. getLoyaltyCard() — READ (auto-create) 
2. getStampHistory() — READ 
3. scanQrCode() — READ (lookup)
4. getAllLoyaltyCards() — READ (paginated)
5. getLoyaltyTiers() — READ 

=== CREATE ===
1. addStampCore() — CREATE (stamp) — Core Engine
2. redeemRewardStamps() — CREATE (negative stamp record)

=== UPDATE ===
1. adminLoyaltyAction() — UPDATE (bulk)
2. updateLoyaltyTiers() — UPDATE (config + batch)

=== NON-CRUD ===
1. addStampOnBookingCompletion() — DELEGATE (entry point → addStampCore)
2. addStampViaQr() — DELEGATE (entry point → addStampCore)
3. addStampViaQrByBookingId() — DELEGATE (entry point → addStampCore)
4. addStampAfterScan() — DELEGATE (entry point → addStampCore)
5. calculateTier() — COMPUTE — pure function: stampCount → tier name using tier config.
6. parseQrCode() — PARSE 
7. generateQrCode() — GENERATE 
8. addRewardInfo() — COMPUTE 


LoyaltyController

1. CUSTOMER — getLoyaltyCard() — READ 
2. CUSTOMER — getStampHistory() — READ
3. CUSTOMER — addStampViaQr() — DELEGATE (→ service.addStampViaQr)
```

4. What are your 3 most complicated functions?
```text
1. addStampCore() — The Stamp Engine: Handles stamp awarding for all stamp entry points, 
prevents duplicate booking stamps, awards 1 or 2 stamps based on the ₱1,000 threshold, 
updates expiry, recalculates tiers, and creates audit records using the supported 
SERVICE or AMOUNT enum source.

2. redeemRewardStamps() — Reward Deduction: Obtains the configured reward threshold, 
deducts stamps without allowing a negative balance, prevents duplicate 
redemption for the same booking, creates a negative audit record, and recalculates 
the customer's tier.

3. adminLoyaltyAction() — Handles ADD_STAMP, REMOVE_STAMP, RESET, and EXTEND. 
Applies the appropriate expiry rules for each action and recalculates the customer's tier.
```