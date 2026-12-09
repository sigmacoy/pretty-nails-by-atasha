Issue 1: (Customer) Duplicate close/back buttons displayed when gallery image preview is opened

Description
When a user opens a gallery image preview, two dismissal controls appear simultaneously: an "X" icon button and a "Back" button with an arrow icon and "Back" label, creating redundant UI controls.

Expected Result
Opening a gallery image preview should display only a single, clear close or back button to dismiss the preview cleanly without duplicate controls.

Actual Result
Both an "X" close button and a labeled "Back" button with an arrow are rendered at the same time in the gallery image preview.

Affected Pages
/gallery

QA STATUS: OPEN

Issue 2: (Admin) "Appointment Date (Oldest First)" sort option does not order by the farthest scheduled appointment date

Description
On the admin bookings management page, selecting the "Appointment Date (Oldest First)" sorting filter does not arrange bookings in the opposite order of "Appointment Date (Newest/Upcoming)" by placing the farthest scheduled appointment dates first.

Expected Result
Sorting by "Appointment Date (Oldest First)" should order bookings by the farthest upcoming/scheduled appointment date first, acting as the exact inverse of the "Appointment Date (Newest/Upcoming)" sort option.

Actual Result
The "Appointment Date (Oldest First)" filter fails to sort bookings starting from the farthest scheduled appointment date.

Affected Pages
/admin/bookings

QA STATUS: OPEN