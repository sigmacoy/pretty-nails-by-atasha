## SIR VONN RAPID-FIRE FOLLOW-UPS (Verbal Answers)

### "Walk me through stamp earning from booking creation to stamp on card."
1. Customer books → `PENDING` (no stamp)
2. Admin confirms → `CONFIRMED` (if `redeemLoyaltyReward=true`, **deduct 9 stamps HERE via `redeemRewardStamps`**)
3. Service done → Admin marks `COMPLETED`
4. `BookingService.completeBooking()` → `loyaltyService.addStampOnBookingCompletion(bookingId, userId)`
5. `addStampCore()`: checks `existsByBookingId` (idempotent), reads `totalPrice`, 1 stamp if ≤₱999, 2 stamps if ≥₱1000
6. Updates card: `stampCount++`, `lastStampAt=now`, `expiresAt=now+12mo`, `tier=recalc()`
7. Creates `LoyaltyStamp` (source=SERVICE, amount=1 or 2)

### "How prevent double-stamp same booking?"
`loyaltyStampRepository.existsByBookingId(bookingId)` at **start of `addStampCore()`**. Returns early with error if true. Works for all 4 entry points (customer QR, staff QR, auto-complete, manual).

### "Difference between CONFIRMED and COMPLETED for loyalty?"
- **CONFIRMED**: Reward redemption executes here (`redeemRewardStamps` deducts 9). Booking locked.
- **COMPLETED**: Stamp earning executes here (`addStampOnBookingCompletion` adds 1-2). Service delivered.
- Separation ensures: can't earn stamp on unconfirmed booking; reward used at confirm not complete.

### "Where is ₱500/₱1000 rule?"
`LoyaltyService.addStampCore()` lines 91–98:
```java
if (bookingId != null && !bookingId.startsWith("MANUAL:")) {
    var bookingOpt = bookingRepository.findById(bookingId);
    if (bookingOpt.isPresent() && bookingOpt.get().getTotalPrice() > 100000) {
        stampsToAdd = 2;  // ₱1000+ = 2 stamps
    }
}
```
Manual stamps (staff) always 1. Condition is `> 100000` so exactly ₱1000 = 1 stamp, ₱1000.01 = 2 stamps.

### "How does staff QR scanner work? Two QR types?"
- **Type 1 — Customer Loyalty Card**: `LOYALTY_CARD:<cardId>`
    - Staff scans → `POST /staff/loyalty/scan` → `scanQrCode()` → returns customer name, stamps, tier
    - Staff clicks "Issue stamps" → `POST /staff/loyalty/stamp-after-scan?loyaltyCardId=...` → `addStampAfterScan()` → +1 stamp (MANUAL_STAFF)
- **Type 2 — Booking QR**: `BOOKING:<bookingId>`
    - Staff scans → `POST /staff/loyalty/stamp` → `addStampViaQrByBookingId()` → validates COMPLETED → adds 1-2 stamps (QR_SCAN_STAFF)

### "How does 12-month rolling expiry work?"
- Card created: `expiresAt = now() + 1 year`
- **Every stamp earned** (any source): `expiresAt = now() + 12 months`
- Active customer (visits <12mo apart) → never expires
- Inactive >12mo → expires, next stamp extends from now
- Admin EXTEND: adds months to current expiry (or now if expired)
- Admin RESET: `expiresAt = now() + 1 year`

### "Customer has 8 stamps, earns 2 → 10. What happens?"
- Tier becomes GOLD (8+ stamps)
- Reward still requires 9 (threshold unchanged)
- Voucher shows at 9+ stamps (`hasRewardAvailable = stampCount >= 9`)
- Admin sees "Reward ready" badge at 10 stamps

### "What if customer redeems with <9 stamps?"
**Frontend blocks it**: `hasRewardAvailable = stampCount >= 9` hides checkbox on Step 4.
**Backend guards**: `redeemRewardStamps()` called only from `confirmBooking()` when `booking.getRedeemLoyaltyReward() == true` — which frontend only sends if ≥9.

### "Where are tiers stored? Dynamic?"
- **Storage**: `Setting` table, key=`loyalty_tiers`, value=JSON array
- **Read**: `getLoyaltyTiers()` deserializes JSON → `LoyaltyTiersDto`
- **Fallback**: Hardcoded BRONZE(0–3), SILVER(4–7), GOLD(8+) if JSON missing/corrupt
- **Write**: `updateLoyaltyTiers()` validates (min 3 tiers, BRONZE/SILVER/GOLD required, no overlaps, ascending minStamps) → saves JSON → **batch recalculates all cards** via `calculateTier(stampCount)`

### "Voucher code — validated on backend?"
**No**. Voucher = `PN-<first8charsOfCardId>` (display only). Staff references it visually. Actual redemption is `redeemLoyaltyReward=true` on booking + admin CONFIRM flow. No backend voucher validation endpoint exists.

### "Concurrent stamp requests — race condition?"
Two protections:
1. **Optimistic locking**: `LoyaltyCard.version` — JPA throws `OptimisticLockException` on concurrent save
2. **Idempotency check**: `existsByBookingId()` in `addStampCore()` — returns early if stamp exists
   Combined: even if two threads pass version check, second hits duplicate booking check.

### "Booking cancelled after reward redeemed — stamps restored?"
**No auto-restore**. Reward deducted at CONFIRM. If admin later cancels, stamps already gone. Requires manual admin `ADD_STAMP` (or `RESET` then re-add) to restore. By design — reward used = committed.

### "QR code formats — how many supported?"
**4 formats in `parseQrCode()`**:
1. `BOOKING:<bookingId>` — preferred
2. `BOOKING:<bookingId>:<stampType>` — legacy
3. `<bookingId>:<stampType>:<timestamp>` — legacy
4. `LOYALTY_CARD:<cardId>` — staff scanner
   All normalize to `ParsedQr(bookingId, stampType)`.

### "What tests exist for loyalty?"
- `LoyaltyServiceTest.java` — unit: duplicate prevention, 2-stamp rule, tier calc, QR parsing, admin actions
- `LoyaltyServiceIntegrationTest.java` — full flows with DB
- `BookingServiceTest.java` — `confirmBooking_whenRedeemLoyaltyReward_shouldDeductStamps`
- `BookingServiceIntegrationTest.java` — `completeBooking_shouldUpdateStatusToCompleted` + stamp

---