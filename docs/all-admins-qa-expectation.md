# All Admins QA Expectations

1. Admin can view dashboard overview -> sees today's bookings, pending approvals, and revenue summary.
2. Admin can see customers' booking appointments (with AM/PM creation time, up to 5 inspiration images, and payment receipt) -> filter by status/date -> confirm (blocked if another active booking overlaps the slot), complete, or cancel booking.
3. Admin can mark booking as completed via the completion checkout modal -> can add an optional add-on amount/reason and choose whether to award a loyalty stamp (bookings > ₱1,000 award 2 stamps).
4. Admin can manage studio availability -> set weekly schedule (closed weekdays, working hours, max clients/day), closed dates, or blocked slots -> `/availability` and `/booking` reflect closed days and hide booked/unavailable slots.
5. Admin can create, edit, or delete services -> `/services` and `/booking` reflect updated prices, durations, and availability.
6. Admin can upload, edit, tag, or delete gallery items -> `/gallery` displays updated lookbook photos and categories.
7. Admin can view customer list -> inspect customer profile, booking history, and loyalty status.
8. Admin can manage loyalty program -> adjust customer stamps or configure 9-stamp Free Nail Set reward and loyalty tiers -> customer `/loyalty` page reflects changes.
9. Admin can view reports at `/admin/reports` -> sees booking trends, popular services, and revenue metrics.
10. Admin can update studio settings at `/admin/settings` and `/admin/settings/general` -> public studio info and booking rules update.
11. Non-admin users cannot access `/admin/*` routes -> redirected or blocked with unauthorized error.
