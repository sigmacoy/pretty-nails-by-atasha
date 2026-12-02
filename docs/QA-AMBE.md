# QA Test Plan — Ambe

**Scope**: 12 QA Tests (6 Customer + 6 Admin) — Auth, Booking, Availability, Completion Checkout, Settings, Access Control  
**Reference Docs**: `All-Customers-Features.md`, `all-customers-qa-expectation.md`, `All-Admins-Features.md`, `all-admins-qa-expectation.md`

---

## Customer Features QA (6)

### 1. Appointment Booking Flow (`/booking`)
- **Feature**: 4-step booking flow — select service, pick date (tomorrow through 1 month ahead) and overlap-safe time slot, auto-fill/enter required contact details (name & phone) with up to 5 inspiration images, and attach required payment receipt screenshot.
- **Expected**: Booking submits successfully; Admin sees it at `/admin/bookings` with AM/PM creation time and status starting as `PENDING`.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 2. Studio Appointment Availability (`/availability`)
- **Feature**: Real-time studio calendar showing open dates, admin-closed weekdays/dates, and booked/blocked slots.
- **Expected**: Admin-closed weekdays and closed dates display as `Closed`; booked or blocked slots show as unavailable.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 3. Double-Booking & Slot-Conflict Prevention (`/booking`)
- **Feature**: Validation blocking duplicate same-day customer bookings and occupied/overlapping time slots.
- **Expected**: Attempting to book twice in a single day or selecting an occupied/overlapping slot is blocked with a clear error message.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 4. Authentication & Session Persistence (`/login`, `/register`, `/logout`, `/verify-email`, `/email-verify`, `/oauth2/callback`)
- **Feature**: Sign up, email verification, email/password login, OAuth2 login, httpOnly cookie session hydration, and hoverable profile dropdown logout.
- **Expected**: Customer receives a persistent session across page reloads, accesses customer routes, and logs out cleanly (syncing 401 logout state).
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 5. Password Recovery (`/forgot-password`, `/reset-password`)
- **Feature**: Forgot password request and password reset flow.
- **Expected**: Customer can request a reset, set a new password at `/reset-password`, and log in with the new password.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 6. My Bookings Management (`/my-bookings`)
- **Feature**: View upcoming and past appointments with AM/PM creation time, inspiration thumbnails, booking status, and cancellation action.
- **Expected**: Customer sees accurate status updates, AM/PM creation time, and can cancel eligible bookings.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

---

## Admin Features QA (6)

### 7. Admin Dashboard Overview (`/admin`)
- **Feature**: Studio overview displaying today's bookings, pending approvals, and revenue summary.
- **Expected**: Dashboard metrics match current booking and revenue records.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 8. Bookings Management & Overlap-Safe Confirmation (`/admin/bookings`)
- **Feature**: View, filter by status/date, inspect details (AM/PM creation time, up to 5 inspiration images, payment receipt), confirm, or cancel bookings.
- **Expected**: Admin can filter and manage bookings; confirming a booking that overlaps another active `PENDING`/`CONFIRMED` booking is blocked.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 9. Booking Completion Checkout Modal (`/admin/bookings`)
- **Feature**: Completion checkout modal when marking an appointment `COMPLETED`, supporting optional add-on amount/reason and a loyalty stamp toggle.
- **Expected**: Marking a booking completed opens the checkout modal, applies any add-on amount/reason, and awards 1 stamp (or 2 stamps if total > ₱1,000) unless opted out.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 10. Studio Availability Management (`/admin/availability`)
- **Feature**: Configure weekly schedule (closed weekdays, working hours, max clients/day), closed dates, and blocked time slots.
- **Expected**: Saved schedule, closed dates, and blocked slots immediately update customer `/availability` and `/booking` views.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 11. Studio Settings (`/admin/settings`, `/admin/settings/general`)
- **Feature**: Configure general studio details and operational booking rules.
- **Expected**: Saved changes update public studio information and booking behavior.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 

### 12. Admin Route Access Control (`/admin/*`)
- **Feature**: Role-based authorization protecting all `/admin/*` routes.
- **Expected**: Non-admin/unauthenticated users cannot access `/admin/*` routes and are redirected or blocked with an unauthorized error.
- **Status**: `[ ] PASS` / `[ ] FAIL`
- **Notes in english after QA on this feature:** 
