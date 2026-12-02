# All Customers QA Expectations

1. Can book appointment at `/booking` -> Admin can see their booking at `/admin/bookings` -> status starts as pending.
2. Can correctly see "Studio Appointment Availability" at `http://localhost:3000/availability` -> booked or blocked dates show as unavailable.
3. Cannot book twice in a single day -> duplicate booking on the same date is blocked to prevent redundancy.
4. Can register, log in, log out, and verify email -> receives session and accesses customer routes.
5. Can reset forgotten password via `/forgot-password` and `/reset-password` -> can log in with new password.
6. Can browse services at `/services` -> sees accurate prices, durations, and descriptions.
7. Can browse lookbook at `/gallery` -> filter by category/attributes -> favorite designs (when logged in).
8. Can view and manage own bookings at `/my-bookings` -> sees status updates and can cancel eligible bookings.
9. Can upload payment proof / complete payment for booking -> Admin can verify payment status.
10. Can view loyalty card, tier, and QR pass at `/loyalty` -> see stamp history at `/loyalty/stamp-history`.
11. Can view and update profile details at `/profile` -> changes persist across sessions.
12. Can receive notifications for booking updates -> status changes reflect in customer view.
