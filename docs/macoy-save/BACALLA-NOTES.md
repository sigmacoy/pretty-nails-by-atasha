# BACALLA DEFENSE NOTES — Digital Loyalty Module

**Module**: Digital Loyalty (Dev 2: Mr. Bacalla)

---

## 1. SERVICE FOLDER & TRANSACTIONAL BOUNDARIES

### Q: "What is your Service folder? What is your transactional?"

**Answer**:

**Service Folder**: `backend/src/main/java/com/prettynails/service/LoyaltyService.java`

This is the **single service class** containing ALL loyalty business logic. No delegation to other services.

**Transactional Boundaries** — Every public method that mutates state is annotated `@Transactional`:

| Method | Transactional? | Purpose |
|--------|---------------|---------|
| `addStampCore()` | ✅ YES | Core stamp issuance logic (called by 4 entry points) |
| `addStampOnBookingCompletion()` | ✅ YES | Auto-stamp when booking marked COMPLETED |
| `addStampViaQr()` | ✅ YES | Customer self-scan QR code |
| `addStampViaQrByBookingId()` | ✅ YES | Staff scans booking QR |
| `addStampAfterScan()` | ✅ YES | Staff adds stamp after loyalty card scan |
| `redeemRewardStamps()` | ✅ YES | Deduct 9 stamps on booking CONFIRM |
| `adminLoyaltyAction()` | ✅ YES | Admin add/remove/reset/extend stamps |
| `updateLoyaltyTiers()` | ✅ YES | Tier config change + batch recalc all cards |
| `getLoyaltyCard()` | ❌ NO | Read-only (auto-creates card if missing) |
| `getStampHistory()` | ❌ NO | Read-only |
| `getAllLoyaltyCards()` | ❌ NO | Read-only (paginated) |
| `getLoyaltyTiers()` | ❌ NO | Read-only |
| `calculateTier()` | ❌ NO | Pure computation |
| `parseQrCode()` | ❌ NO | Pure parsing |
| `generateQrCode()` | ❌ NO | Pure generation |

**Why this design**: Single service = single source of truth for stamp rules. Only cross-service call is `BookingService` → `LoyaltyService` (two call sites: `confirmBooking` and `completeBooking`). Optimistic locking on `LoyaltyCard.version` handles concurrency.

---

## 2. FEATURES — CRUD vs NON-CRUD & COMPLICATED FUNCTIONS

### Q: "In Service and Controller folders — what are YOUR features? What are CRUD and NON-CRUD? Pick your complicated functions."

### 2.1 LOYALTY SERVICE — Complete Method Map

| Method | Feature Category | CRUD/Non-CRUD | Complexity | Why Complex |
|--------|------------------|---------------|------------|-------------|
| `getLoyaltyCard(userId)` | USER | READ (auto-create) | Low | Auto-creates card + generates QR if missing |
| `getStampHistory(userId)` | USER | READ | Low | Maps enum source → display type |
| `addStampCore(userId, bookingId, source, includeRewardThreshold)` | USER/ADMIN | **NON-CRUD (Core Logic)** | **HIGH** | Idempotency, ₱500/₱1000 rules, tier recalc, expiry rolling, audit stamp |
| `addStampOnBookingCompletion(bookingId, userId)` | USER | CREATE (stamp) | Medium | Called by BookingService, no reward threshold |
| `addStampViaQr(userId, qrCode)` | USER | CREATE (stamp) | Medium | Validates ownership + COMPLETED status |
| `addStampViaQrByBookingId(qrCode)` | STAFF | CREATE (stamp) | Medium | No user auth, validates COMPLETED |
| `scanQrCode(qrCode)` | STAFF | READ (lookup) | Low | Parses `LOYALTY_CARD:<id>` format |
| `addStampAfterScan(loyaltyCardId)` | STAFF | CREATE (stamp) | Low | Manual booking ID, source=MANUAL_STAFF |
| `redeemRewardStamps(userId, bookingId, stampCountToDeduct)` | USER/ADMIN | **NON-CRUD (Deduction)** | **HIGH** | Negative stamp, tier drop, audit trail |
| `getAllLoyaltyCards(search, pageable)` | ADMIN | READ (paginated) | Low | DB-level search + pagination |
| `adminLoyaltyAction(request)` | ADMIN | UPDATE (bulk) | **HIGH** | 4 actions (ADD/REMOVE/RESET/EXTEND) + tier recalc |
| `getLoyaltyTiers()` | ADMIN/USER | READ | Low | JSON from Settings table + fallback |
| `updateLoyaltyTiers(request)` | ADMIN | UPDATE (config) | **HIGH** | Validation + batch recalc all cards |
| `calculateTier(stampCount)` | INTERNAL | COMPUTE | Medium | Dynamic config + hardcoded fallback |
| `parseQrCode(qrCode)` | INTERNAL | PARSE | Medium | 4 QR formats supported |
| `generateQrCode(cardId)` | INTERNAL | GENERATE | Low | zxing base64 PNG |

### 2.2 LOYALTY CONTROLLER — Complete Endpoint Map

| Endpoint | Role | Calls Service | CRUD/Non-CRUD |
|----------|------|---------------|---------------|
| `GET /api/loyalty/card` | CUSTOMER | `getLoyaltyCard()` | READ |
| `GET /api/loyalty/stamps` | CUSTOMER | `getStampHistory()` | READ |
| `POST /api/loyalty/stamp` | CUSTOMER | `addStampViaQr()` | **NON-CRUD (stamp issuance)** |
| `POST /api/staff/loyalty/scan` | STAFF/ADMIN | `scanQrCode()` | READ |
| `POST /api/staff/loyalty/stamp` | STAFF/ADMIN | `addStampViaQrByBookingId()` | **NON-CRUD** |
| `POST /api/staff/loyalty/stamp-after-scan` | STAFF/ADMIN | `addStampAfterScan()` | **NON-CRUD** |
| `GET /api/admin/loyalty` | ADMIN | `getAllLoyaltyCards()` | READ |
| `POST /api/admin/loyalty` | ADMIN | `adminLoyaltyAction()` | **NON-CRUD (bulk adjust)** |
| `GET /api/admin/loyalty/tiers` | ADMIN | `getLoyaltyTiers()` | READ |
| `PUT /api/admin/loyalty/tiers` | ADMIN | `updateLoyaltyTiers()` | **NON-CRUD (config + batch)** |

### 2.3 MY 3 MOST COMPLICATED FUNCTIONS (Pick These for Deep Dive)

#### **1. `addStampCore()` — The Stamp Engine (Lines 68–133)**
**Why complex**: Single method handles 5 stamp sources, prevents duplicates, calculates 1 vs 2 stamps based on `totalPrice > 100000`, rolls expiry 12 months, recalculates tier, creates audit record. All entry points (customer QR, staff QR, auto-completion, manual) funnel here.

**Key Logic**:
```java
// Idempotency check
if (loyaltyStampRepository.existsByBookingId(bookingId)) {
    return StampResponse.builder().success(false).message("Stamp already exists").build();
}

// Auto-create card if missing
LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId)
    .orElseGet(() -> createNewCard(userId));

// ₱500/₱1000 rule
int stampsToAdd = 1;
if (bookingId != null && !bookingId.startsWith("MANUAL:")) {
    var bookingOpt = bookingRepository.findById(bookingId);
    if (bookingOpt.isPresent() && bookingOpt.get().getTotalPrice() > 100000) {
        stampsToAdd = 2;  // ₱1000+ = 2 stamps
    }
}

// Update card
loyaltyCard.setStampCount(newStampCount);
loyaltyCard.setLastStampAt(now);
loyaltyCard.setExpiresAt(now.plusMonths(12));  // Rolling 12-month expiry
loyaltyCard.setTier(calculateTier(newStampCount));

// Audit trail
LoyaltyStamp stamp = LoyaltyStamp.builder()
    .source(LoyaltyStamp.StampSource.valueOf(source))
    .amount(stampsToAdd)
    .build();
```

#### **2. `redeemRewardStamps()` — Reward Deduction (Lines 496–519)**
**Why complex**: Runs at **booking CONFIRM** (not completion). Deducts exactly `rewardThreshold` (default 9), creates **negative** `LoyaltyStamp` (source=REWARD_REDEMPTION), tier may drop (GOLD→SILVER), zero downpayment on booking.

**Key Logic**:
```java
@Transactional
public void redeemRewardStamps(String userId, String bookingId, int stampCountToDeduct) {
    LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId).orElseThrow(...);
    
    int current = loyaltyCard.getStampCount() != null ? loyaltyCard.getStampCount() : 0;
    int newCount = Math.max(0, current - stampCountToDeduct);  // Clamp at 0
    loyaltyCard.setStampCount(newCount);
    
    // Tier recalc AFTER deduction
    loyaltyCard.setTier(calculateTier(newCount));
    loyaltyCardRepository.save(loyaltyCard);
    
    // Negative audit stamp
    LoyaltyStamp redemptionStamp = LoyaltyStamp.builder()
        .source(LoyaltyStamp.StampSource.REWARD_REDEMPTION)
        .amount(-stampCountToDeduct)  // NEGATIVE amount
        .build();
    loyaltyStampRepository.save(redemptionStamp);
}
```

**Called from**: `BookingService.confirmBooking()` line 482 — only when `booking.getRedeemLoyaltyReward() == true`

#### **3. `adminLoyaltyAction()` — 4-in-1 Admin Mutation (Lines 534–588)**
**Why complex**: Single endpoint handles ADD_STAMP, REMOVE_STAMP, RESET, EXTEND. Each has different expiry logic:

| Action | Stamp Logic | Expiry Logic |
|--------|-------------|--------------|
| ADD_STAMP | `+amount` | `expiresAt = now + 12mo` |
| REMOVE_STAMP | `-amount` (clamp 0) | Keep expiry if stamps > 0 |
| RESET | `= 0` | `expiresAt = now + 1yr` |
| EXTEND | unchanged | `+months` to current expiry (or now if expired) |

All recalc tier + return updated `AdminLoyaltyCardDto`.

---

## 3. USER-FACING FEATURES (Standalone)

| Feature | Implementation | Key Files |
|---------|----------------|-----------|
| **Digital stamp card view & balance** | `GET /api/loyalty/card` → `LoyaltyCardDto` | `LoyaltyCard.tsx`, `LoyaltyPage.tsx` |
| **Personal QR code presentation** | `LOYALTY_CARD:<cardId>` format, base64 PNG | `LoyaltyService.generateQrCode()` |
| **Reward progress tracking** | 9 stamps = free gel set, tier badges (BRONZE/SILVER/GOLD) | `LoyaltyCard.tsx` stamp wells |
| **Voucher redemption** | Checkbox on booking Step 4, `redeemLoyaltyReward=true` | `BookingStep4.tsx` (inline in BookingForm) |
| **Stamp/reward history** | `GET /api/loyalty/stamps` → filterable history tab | `LoyaltyPage.tsx` History tab |

---

## 4. ADMIN-FACING FEATURES (Standalone)

| Feature | Implementation | Key Files |
|---------|----------------|-----------|
| **Staff QR scanner** | 2 QR types: `LOYALTY_CARD:<id>` (lookup) + `BOOKING:<id>` (stamp) | `AdminLoyaltyPage.tsx` + `CompletionCheckoutModal` |
| **₱500/₱1000 stamp rules** | `addStampCore()` logic: ≤₱999 = 1 stamp, ≥₱1000 = 2 stamps | `LoyaltyService.java:91-98` |
| **Reward redemption approval** | Happens at `CONFIRM` (not complete) via `confirmBooking()` | `BookingService.java:480-483` |
| **12-month expiration settings** | Rolling expiry on every stamp; admin EXTEND/RESET actions | `LoyaltyService.java:104-105, 568-573` |

---

## 5. SIR VONN FOLLOW-UP QUESTIONS — Rapid-Fire Answers

### Q: "Walk me through stamp earning from booking creation to stamp on card."
**A**:
1. Customer books → `PENDING` (no stamp)
2. Admin confirms → `CONFIRMED` (if `redeemLoyaltyReward=true`, **deduct 9 stamps HERE**)
3. Service done → Admin marks `COMPLETED`
4. `BookingService.completeBooking()` → `loyaltyService.addStampOnBookingCompletion(bookingId, userId)`
5. `addStampCore()`: checks `existsByBookingId` (idempotent), reads `totalPrice`, 1 stamp if ≤₱999, 2 stamps if ≥₱1000
6. Updates card: `stampCount++`, `lastStampAt=now`, `expiresAt=now+12mo`, `tier=recalc()`
7. Creates `LoyaltyStamp` (source=SERVICE, amount=1 or 2)

### Q: "How prevent double-stamp same booking?"
**A**: `loyaltyStampRepository.existsByBookingId(bookingId)` at **start of `addStampCore()`**. Returns early with error if true. Works for all 4 entry points (customer QR, staff QR, auto-complete, manual).

### Q: "Difference between CONFIRMED and COMPLETED for loyalty?"
**A**:
- **CONFIRMED**: Reward redemption executes here (`redeemRewardStamps` deducts 9). Booking locked.
- **COMPLETED**: Stamp earning executes here (`addStampOnBookingCompletion` adds 1-2). Service delivered.
- Separation ensures: can't earn stamp on unconfirmed booking; reward used at confirm not complete.

### Q: "Where is ₱500/₱1000 rule?"
**A**: `LoyaltyService.addStampCore()` lines 91–98:
```java
if (bookingId != null && !bookingId.startsWith("MANUAL:")) {
    var bookingOpt = bookingRepository.findById(bookingId);
    if (bookingOpt.isPresent() && bookingOpt.get().getTotalPrice() > 100000) {
        stampsToAdd = 2;  // ₱1000+ = 2 stamps
    }
}
```
Manual stamps (staff) always 1. Condition is `> 100000` so exactly ₱1000 = 1 stamp, ₱1000.01 = 2 stamps.

### Q: "How does staff QR scanner work? Two QR types?"
**A**:
- **Type 1 — Customer Loyalty Card**: `LOYALTY_CARD:<cardId>`
  - Staff scans → `POST /staff/loyalty/scan` → `scanQrCode()` → returns customer name, stamps, tier
  - Staff clicks "Issue stamps" → `POST /staff/loyalty/stamp-after-scan?loyaltyCardId=...` → `addStampAfterScan()` → +1 stamp (MANUAL_STAFF)
- **Type 2 — Booking QR**: `BOOKING:<bookingId>`
  - Staff scans → `POST /staff/loyalty/stamp` → `addStampViaQrByBookingId()` → validates COMPLETED → adds 1-2 stamps (QR_SCAN_STAFF)

### Q: "How does 12-month rolling expiry work?"
**A**:
- Card created: `expiresAt = now() + 1 year`
- **Every stamp earned** (any source): `expiresAt = now() + 12 months`
- Active customer (visits <12mo apart) → never expires
- Inactive >12mo → expires, next stamp extends from now
- Admin EXTEND: adds months to current expiry (or now if expired)
- Admin RESET: `expiresAt = now() + 1 year`

### Q: "Customer has 8 stamps, earns 2 → 10. What happens?"
**A**:
- Tier becomes GOLD (8+ stamps)
- Reward still requires 9 (threshold unchanged)
- Voucher shows at 9+ stamps (`hasRewardAvailable = stampCount >= 9`)
- Admin sees "Reward ready" badge at 10 stamps

### Q: "What if customer redeems with <9 stamps?"
**A**: **Frontend blocks it**: `hasRewardAvailable = stampCount >= 9` hides checkbox on Step 4.
**Backend guards**: `redeemRewardStamps()` called only from `confirmBooking()` when `booking.getRedeemLoyaltyReward() == true` — which frontend only sends if ≥9.

### Q: "Where are tiers stored? Dynamic?"
**A**:
- **Storage**: `Setting` table, key=`loyalty.tiers`, value=JSON array
- **Read**: `getLoyaltyTiers()` deserializes JSON → `LoyaltyTiersDto`
- **Fallback**: Hardcoded BRONZE(0–3), SILVER(4–7), GOLD(8+) if JSON missing/corrupt
- **Write**: `updateLoyaltyTiers()` validates (min 3 tiers, BRONZE/SILVER/GOLD required, no overlaps, ascending minStamps) → saves JSON → **batch recalculates all cards** via `calculateTier(stampCount)`

### Q: "Voucher code — validated on backend?"
**A**: **No**. Voucher = `PN-<first8charsOfCardId>` (display only). Staff references it visually. Actual redemption is `redeemLoyaltyReward=true` on booking + admin CONFIRM flow. No backend voucher validation endpoint exists.

### Q: "Concurrent stamp requests — race condition?"
**A**: Two protections:
1. **Optimistic locking**: `LoyaltyCard.version` — JPA throws `OptimisticLockException` on concurrent save
2. **Idempotency check**: `existsByBookingId()` in `addStampCore()` — returns early if stamp exists
Combined: even if two threads pass version check, second hits duplicate booking check.

### Q: "Booking cancelled after reward redeemed — stamps restored?"
**A**: **No auto-restore**. Reward deducted at CONFIRM. If admin later cancels, stamps already gone. Requires manual admin `ADD_STAMP` (or `RESET` then re-add) to restore. This is by design — reward used = committed.

### Q: "QR code formats — how many supported?"
**A**: **4 formats in `parseQrCode()`**:
1. `BOOKING:<bookingId>` — preferred
2. `BOOKING:<bookingId>:<stampType>` — legacy
3. `<bookingId>:<stampType>:<timestamp>` — legacy
4. `LOYALTY_CARD:<cardId>` — staff scanner
All normalize to `ParsedQr(bookingId, stampType)`.

### Q: "What tests exist for loyalty?"
**A**:
- `LoyaltyServiceTest.java` — unit tests: duplicate prevention, 2-stamp rule, tier calc, QR parsing, admin actions
- `LoyaltyServiceIntegrationTest.java` — full flows with DB
- `BookingServiceTest.java` — `confirmBooking_whenRedeemLoyaltyReward_shouldDeductStamps`
- `BookingServiceIntegrationTest.java` — `completeBooking_shouldUpdateStatusToCompleted` + stamp

---

## 6. PERCENTAGE USE OF AI

### Q: "Percentage use of AI? (Assume we use all AI to edit all CODES, but troubleshoot debugs, and changes code logics)."

**Answer**:

**Overall**: ~65% AI-assisted across full stack.

**Breakdown**:
- **Backend (LoyaltyService, Controller, Entities, DTOs, Tests)**: ~70%
  - AI drafted: business logic, QR parsing, tier calculation, stamp rules, idempotency checks
  - Human refined: edge cases (concurrent stamps, negative clamp, optimistic locking), security (role checks), test scenarios
- **Frontend (LoyaltyCard, LoyaltyPage, AdminLoyaltyPage, Admin Settings, BookingForm Step 4)**: ~60%
  - AI scaffolded: component structure, API integration, state management, TypeScript types
  - Human polished: visual design (stamp wells, tier cards, modals), UX flow (3-tab loyalty page), accessibility
- **Admin QR Scanner (CompletionCheckoutModal)**: ~40%
  - Human architected: multi-step modal, scanner integration, quick-issue presets
  - AI filled: form handling, API calls, toast feedback

**Human Value**: Architecture decisions (single service, @Transactional boundaries), business rule encoding (₱500/₱1000, 9-stamp threshold, rolling expiry), edge case handling (duplicate prevention, tier drop on redeem), security review (role-based endpoints), UX polish.

---

## MORE

---
My Loyalty module is organized into two folders. 
The service folder contains one file, LoyaltyService.java, 
which spans over 700 lines and holds all the business logic. 
For the controller folder, I have only one file, LoyaltyController.java, 
which exposes 10 endpoints.

**End of Notes** — Mr. Bacalla ready for any question.