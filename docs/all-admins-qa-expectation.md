# All Admins QA Expectations

1. Admin can view dashboard overview -> sees today's bookings, pending approvals, and revenue summary.
2. Admin can see customers' booking appointments -> filter by status/date -> approve, complete, or cancel booking.
3. Admin can mark booking as completed -> customer receives loyalty stamp automatically.
4. Admin can manage studio availability -> set open/closed dates, working hours, or blocked slots -> `/availability` updates for customers.
5. Admin can create, edit, or delete services -> `/services` and `/booking` reflect updated prices, durations, and availability.
6. Admin can upload, edit, tag, or delete gallery items -> `/gallery` displays updated lookbook photos and categories.
7. Admin can view customer list -> inspect customer profile, booking history, and loyalty status.
8. Admin can manage loyalty program -> adjust customer stamps/points or configure loyalty tiers -> customer `/loyalty` page reflects changes.
9. Admin can scan customer QR/loyalty pass at `/scanner` -> verifies customer identity and awards/redeems stamp.
10. Admin can view reports at `/admin/reports` -> sees booking trends, popular services, and revenue metrics.
11. Admin can update studio settings at `/admin/settings` and `/admin/settings/general` -> public studio info and booking rules update.
12. Non-admin users cannot access `/admin/*` routes -> redirected or blocked with unauthorized error.
