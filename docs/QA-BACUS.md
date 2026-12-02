# QA Test Plan — Bacus

**Scope**: 11 QA Tests (6 Customer + 5 Admin) — Services, Gallery, Payment Proof, Loyalty & Tiers, Profile, Notifications, Customers, Reports  
**Reference Docs**: `All-Customers-Features.md`, `all-customers-qa-expectation.md`, `All-Admins-Features.md`, `all-admins-qa-expectation.md`

---

## Customer Features QA (6)

### 1. Public Home & Services Catalog (`/`, `/services`)
- **Feature**: Browse studio overview, service catalog, pricing, durations, and descriptions.
- **Expected**: Services display accurate prices, durations, variants, and descriptions matching admin configuration.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 2. Lookbook Gallery & Favorites (`/gallery`)
- **Feature**: Browse nail designs, separate category tabs from attribute filter bar, and save/remove favorites when logged in.
- **Expected**: Category tabs and attribute filters narrow designs accurately; logged-in customers can favorite/unfavorite designs and persist them.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 3. Payment Receipt Upload & Verification (`/booking` Step 4, `/my-bookings`)
- **Feature**: Required payment receipt screenshot upload during booking submission and payment proof visibility.
- **Expected**: Receipt screenshot attaches and uploads cleanly; Admin can view the proof and verify payment status.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 4. Customer Loyalty Card & Stamp History (`/loyalty`, `/loyalty/stamp-history`)
- **Feature**: Digital 9-stamp loyalty card (Free Nail Set reward at 9 stamps), tier progress, and stamp history log.
- **Expected**: Loyalty card shows accurate stamp count out of 9, tier progress, and stamp history reflects earned/redeemed/adjusted stamps.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 5. Customer Profile Management (`/profile`)
- **Feature**: View and update personal account information.
- **Expected**: Updated profile details save successfully and persist across sessions.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 6. Booking Status Notifications
- **Feature**: Customer notifications and UI updates for booking confirmations, status changes, and reminders.
- **Expected**: Booking status changes trigger visible updates/notifications in the customer view.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

---

## Admin Features QA (5)

### 7. Services Management (`/admin/services`)
- **Feature**: Create, update, and delete nail services, pricing, variants, and durations.
- **Expected**: Created/edited/deleted services immediately reflect on public `/services` and `/booking`.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 8. Gallery Management (`/admin/gallery`)
- **Feature**: Upload, edit, categorize, tag, and delete lookbook images.
- **Expected**: Uploaded, edited, or deleted lookbook items immediately reflect on public `/gallery`.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 9. Customers Management (`/admin/customers`)
- **Feature**: View customer list and inspect customer profile, booking history, and loyalty status.
- **Expected**: Customer list loads accurately and each customer's booking history and loyalty stamp status match records.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 10. Loyalty & Tiers Management (`/admin/loyalty`, `/admin/loyalty/tiers`)
- **Feature**: Adjust customer stamps and configure 9-stamp Free Nail Set reward and loyalty tier rules.
- **Expected**: Stamp adjustments and tier rule updates save cleanly and reflect on the customer `/loyalty` page.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 11. Reports & Analytics (`/admin/reports`)
- **Feature**: View booking trends, booking volume, popular services, and revenue metrics.
- **Expected**: Charts and summary metrics accurately reflect completed and active booking data.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 
