# All Customers QA Expectations

1. Can book appointment at `/booking` (date restricted to tomorrow through 1 month ahead, up to 5 inspiration images, required contact details in Step 3, required payment receipt screenshot in Step 4) -> Admin sees booking at `/admin/bookings` with AM/PM creation time and status starting as pending.
2. Can correctly see "Studio Appointment Availability" at `http://localhost:3000/availability` -> admin-closed weekdays/dates show as Closed and booked/blocked slots show as unavailable.
3. Cannot book twice in a single day or book an occupied/overlapping time slot -> duplicate/conflicting slot bookings are blocked.
4. Can register, log in (including OAuth2), log out, and verify email -> httpOnly cookie session persists across reloads and accesses customer routes.
5. Can reset forgotten password via `/forgot-password` and `/reset-password` -> can log in with new password.
6. Can browse services at `/services` -> sees accurate prices, durations, and descriptions.
7. Can browse lookbook at `/gallery` -> filter by category/attributes -> favorite designs (when logged in).
8. Can view and manage own bookings at `/my-bookings` -> sees status updates, AM/PM creation time, and can cancel eligible bookings.
9. Can upload payment receipt screenshot during booking / view payment proof -> Admin can verify payment status.
10. Can view digital 9-stamp loyalty card (Free Nail Set reward) and tier progress at `/loyalty` -> see stamp history at `/loyalty/stamp-history`.
11. Can view and update profile details at `/profile` -> changes persist across sessions.
12. Can receive notifications for booking updates -> status changes reflect in customer view.
