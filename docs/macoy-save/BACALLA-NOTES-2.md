# BACALLA DEFENSE NOTES — Digital Loyalty Module (Focused)

**Module**: Digital Loyalty (Dev 2: Mr. Bacalla)
**Files in Scope**: `LoyaltyService.java`, `LoyaltyController.java` only
**Defense Target**: Sir Vonn code-vs-explanation audit

---

## Q2: SERVICE FOLDER & TRANSACTIONAL BOUNDARIES

### "What is your Service folder?"

**Answer**: Single file — `backend/src/main/java/com/prettynails/service/LoyaltyService.java`

**Structure**:
- One `@Service` class: `LoyaltyService`
- ~700 lines, ALL loyalty business logic lives here
- No sub-packages, no delegate services
- Injects: `LoyaltyCardRepository`, `LoyaltyStampRepository`, `BookingRepository`, `SettingRepository`, `UserRepository`, `AdminService`, `ObjectMapper`, `TimeProvider`

### "What is your transactional?"

**Answer**: 8 public methods annotated `@Transactional` — every mutating operation:

| Method | Line | Why Transactional |
|--------|------|-------------------|
| `addStampOnBookingCompletion()` | 53 | Called by BookingService.completeBooking() — writes card + stamp |
| `addStampCore()` | 68 | Core engine — writes card + stamp, tier recalc, expiry roll |
| `addStampViaQr()` | 320 | Customer self-scan — writes card + stamp |
| `addStampViaQrByBookingId()` | 370 | Staff scan booking QR — writes card + stamp |
| `addStampAfterScan()` | 481 | Staff manual issue — writes card + stamp |
| `redeemRewardStamps()` | 496 | Booking CONFIRM — deducts 9 stamps, writes negative stamp |
| `adminLoyaltyAction()` | 534 | Admin bulk mutate — ADD/REMOVE/RESET/EXTEND |
| `updateLoyaltyTiers()` | 618 | Config change + batch recalc ALL cards |

**Read-only methods (NO @Transactional)**:
- `getLoyaltyCard()` — auto-creates if missing (writes but idempotent, no annotation)
- `getStampHistory()`, `getAllLoyaltyCards()`, `getLoyaltyTiers()`, `calculateTier()`, `parseQrCode()`, `generateQrCode()`

**Concurrency protection**: `LoyaltyCard.version` (optimistic locking) + `existsByBookingId()` idempotency check in `addStampCore()`.

---

## Q3: FEATURES — CRUD vs NON-CRUD & COMPLICATED FUNCTIONS

### 3.1 MY FEATURES (from requirements + implementation)

| User Feature | Service Method(s) | Controller Endpoint |
|--------------|-------------------|---------------------|
| Digital stamp card view & balance | `getLoyaltyCard()` | `GET /api/loyalty/card` |
| Personal QR code presentation | `generateQrCode()` (internal) | Returned in `LoyaltyCardDto.qrCode` |
| Reward progress tracking | `calculateTier()`, `getLoyaltyCard()` | `GET /api/loyalty/card` → `hasRewardAvailable`, `tier` |
| Voucher redemption | `redeemRewardStamps()` | Triggered via `BookingForm` Step 4 checkbox → `confirmBooking()` |
| Stamp/reward history | `getStampHistory()` | `GET /api/loyalty/stamps` |

| Admin Feature | Service Method(s) | Controller Endpoint |
|---------------|-------------------|---------------------|
| Staff QR scanner | `scanQrCode()`, `addStampViaQrByBookingId()`, `addStampAfterScan()` | `POST /staff/loyalty/scan`, `/staff/loyalty/stamp`, `/staff/loyalty/stamp-after-scan` |
| Stamp issuance logic (₱500/₱1000) | `addStampCore()` lines 91–98 | All stamp entry points funnel here |
| Reward redemption approval | `redeemRewardStamps()` | Implicit via `confirmBooking()` when `redeemLoyaltyReward=true` |
| Stamp expiration settings (12mo) | `addStampCore()` line 105, `adminLoyaltyAction()` EXTEND/RESET | `PUT /admin/loyalty/tiers` (expiry config), admin actions |

---

### 3.2 CRUD vs NON-CRUD CLASSIFICATION

#### LoyaltyService Methods

| Method | CRUD Type | Category | Complexity |
|--------|-----------|----------|------------|
| `getLoyaltyCard()` | **READ** (auto-create) | User | Low |
| `getStampHistory()` | **READ** | User | Low |
| `addStampCore()` | **NON-CRUD (Core Logic)** | User/Admin | **HIGH** ⭐ |
| `addStampOnBookingCompletion()` | **CREATE** (stamp) | User | Medium |
| `addStampViaQr()` | **CREATE** (stamp) | User | Medium |
| `addStampViaQrByBookingId()` | **CREATE** (stamp) | Staff | Medium |
| `scanQrCode()` | **READ** (lookup) | Staff | Low |
| `addStampAfterScan()` | **CREATE** (stamp) | Staff | Low |
| `redeemRewardStamps()` | **NON-CRUD (Deduction)** | User/Admin | **HIGH** ⭐ |
| `getAllLoyaltyCards()` | **READ** (paginated) | Admin | Low |
| `adminLoyaltyAction()` | **UPDATE** (bulk) | Admin | **HIGH** ⭐ |
| `getLoyaltyTiers()` | **READ** | Admin/User | Low |
| `updateLoyaltyTiers()` | **UPDATE** (config + batch) | Admin | High |
| `calculateTier()` | **COMPUTE** | Internal | Medium |
| `parseQrCode()` | **PARSE** | Internal | Medium |
| `generateQrCode()` | **GENERATE** | Internal | Low |

#### LoyaltyController Endpoints

| Endpoint | Role | Service Call | CRUD/Non-CRUD |
|----------|------|--------------|---------------|
| `GET /loyalty/card` | CUSTOMER | `getLoyaltyCard()` | READ |
| `GET /loyalty/stamps` | CUSTOMER | `getStampHistory()` | READ |
| `POST /loyalty/stamp` | CUSTOMER | `addStampViaQr()` | **NON-CRUD** |
| `POST /staff/loyalty/scan` | ADMIN | `scanQrCode()` | READ |
| `POST /staff/loyalty/stamp` | ADMIN | `addStampViaQrByBookingId()` | **NON-CRUD** |
| `POST /staff/loyalty/stamp-after-scan` | ADMIN | `addStampAfterScan()` | **NON-CRUD** |
| `GET /admin/loyalty` | ADMIN | `getAllLoyaltyCards()` | READ |
| `POST /admin/loyalty` | ADMIN | `adminLoyaltyAction()` | **NON-CRUD** |
| `GET /admin/loyalty/tiers` | ADMIN | `getLoyaltyTiers()` | READ |
| `PUT /admin/loyalty/tiers` | ADMIN | `updateLoyaltyTiers()` | **NON-CRUD** |

---

### 3.3 MY 3 MOST COMPLICATED FUNCTIONS (Deep-Dive Ready)

#### ⭐ 1. `addStampCore()` — Lines 68–133 — The Stamp Engine
**Why**: Single method handles 5 stamp sources, prevents duplicates, calculates 1 vs 2 stamps (₱1000 threshold), rolls expiry 12 months, recalculates tier, creates audit record. All 4 entry points funnel here.

**Key Logic**:
```java
// Idempotency — prevents double-stamp same booking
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

// Update card — stampCount, lastStampAt, expiresAt (rolling 12mo), tier
loyaltyCard.setStampCount(newStampCount);
loyaltyCard.setLastStampAt(now);
loyaltyCard.setExpiresAt(now.plusMonths(12));
loyaltyCard.setTier(calculateTier(newStampCount));

// Audit trail
LoyaltyStamp stamp = LoyaltyStamp.builder()
    .source(LoyaltyStamp.StampSource.valueOf(source))
    .amount(stampsToAdd)
    .build();
```

**Sources handled**: `SERVICE` (auto-complete), `QR_SCAN` (customer), `QR_SCAN_STAFF` (staff booking scan), `MANUAL_STAFF` (staff after card scan), `REWARD_REDEMPTION` (negative, via `redeemRewardStamps`)

---

#### ⭐ 2. `redeemRewardStamps()` — Lines 496–519 — Reward Deduction at CONFIRM
**Why**: Runs at **booking CONFIRM** (not completion). Deducts exactly `rewardThreshold` (default 9), creates **negative** `LoyaltyStamp` (source=REWARD_REDEMPTION), tier may drop (GOLD→SILVER), zero downpayment on booking.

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
    
    // Negative audit stamp — source=REWARD_REDEMPTION, amount=-9
    LoyaltyStamp redemptionStamp = LoyaltyStamp.builder()
        .source(LoyaltyStamp.StampSource.REWARD_REDEMPTION)
        .amount(-stampCountToDeduct)
        .build();
    loyaltyStampRepository.save(redemptionStamp);
}
```

**Called from**: `BookingService.confirmBooking()` line 482 — only when `booking.getRedeemLoyaltyReward() == true`

---

#### ⭐ 3. `adminLoyaltyAction()` — Lines 534–588 — 4-in-1 Admin Mutation
**Why**: Single endpoint handles ADD_STAMP, REMOVE_STAMP, RESET, EXTEND. Each has different expiry logic:

| Action | Stamp Logic | Expiry Logic |
|--------|-------------|--------------|
| `ADD_STAMP` | `+amount` | `expiresAt = now + 12mo` |
| `REMOVE_STAMP` | `-amount` (clamp 0) | Keep expiry if stamps > 0 |
| `RESET` | `= 0` | `expiresAt = now + 1yr` |
| `EXTEND` | unchanged | `+months` to current expiry (or now if expired) |

All recalc tier + return updated `AdminLoyaltyCardDto`.

---

**End of Notes** — Mr. Bacalla ready for Sir Vonn on `LoyaltyService.java` and `LoyaltyController.java`.