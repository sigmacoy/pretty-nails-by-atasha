Issue 1: (Customer) Clicking on gallery items or clicking on the favorite button forces a logout

Description
When a logged-in customer clicks on gallery items or clicks the favorite button on a nail design, the session terminates and forces the account to log out.

Expected Result
Logged-in customers should be able to view gallery items and save or remove favorites without losing their active session.

Actual Result
Clicking on gallery items or the favorite button forces the customer account to log out and redirects away from the page.

Affected Pages
/gallery
/services

QA Status
FIXED ✅

---

Issue 2: (Admin) Cannot view attached payment proof by customer in the bookings tab

Description
When inspecting customer bookings on the admin bookings page, the payment receipt screenshot uploaded by the customer during booking submission cannot be viewed.

Expected Result
Admins should be able to open and view the attached customer payment proof screenshot on the bookings page to verify payment status.

Actual Result
The attached payment proof is not viewable on the admin bookings page.

Affected Pages
/admin/bookings
/booking
/my-bookings

QA Status
FIXED ✅

---

Issue 3: (Admin) Cannot change appointment status of customers

Description
When an admin attempts to update a customer's appointment status, the backend throws an `UnexpectedRollbackException` (`Transaction silently rolled back because it has been marked as rollback-only`) and fails to save the change.

Expected Result
Admins should be able to change customer appointment statuses (such as confirming or completing bookings) without transaction errors.

Actual Result
Changing the appointment status fails with `org.springframework.transaction.UnexpectedRollbackException: Transaction silently rolled back because it has been marked as rollback-only` in the backend logs (`2026-12-05T13:52:01.243+08:00`).

Affected Pages
/admin/bookings

QA Status
FIXED ✅

---

Issue 4: (Customer) Loyalty Card still displays 10-stamp reward text instead of 9-stamp Free Nail Set reward

Description
The digital loyalty card on the customer loyalty page still displays copy referencing a 10-stamp complimentary gel reward ("10-Stamp Complimentary Gel Reward, 10 completed appointments unlock a complimentary structured BIAB overlay or gel manicure treatment. Present this card to your nail artist during checkout to redeem.") instead of the configured 9-stamp Free Nail Set reward.

Expected Result
The loyalty card should display the 9-stamp Free Nail Set reward details and accurate stamp progress out of 9.

Actual Result
The loyalty card still displays the outdated 10-stamp reward description.

Affected Pages
/loyalty
/loyalty/stamp-history

QA Status
FIXED ✅

---

Issue 5: (Customer) Cannot confirm customer-side booking status updates or notifications due to Issue 3

Description
Because admins cannot update customer appointment statuses (Issue 3), it is not possible to verify whether booking status updates and confirmation notifications appear properly on the customer side.

Expected Result
When an admin updates a booking status, the customer view should reflect the new status and trigger visible booking status notifications.

Actual Result
Customer-side booking status changes and confirmation notifications cannot be verified because status updates fail on the admin side.

Affected Pages
/my-bookings

QA Status
FIXED ✅

---

Issue 6: (Customer) Service price changes made by admin do not reflect in customer view or new bookings

Description
After an admin updates service prices in the admin services management page, the customer-facing catalog and booking flow still display and calculate bookings using the old price.

Expected Result
Created or updated service prices configured by the admin should immediately reflect on the public `/services` catalog and `/booking` flow.

Actual Result
The customer view continues showing the old service prices and applies the outdated price when creating new bookings.

Affected Pages
/services
/booking
/admin/services

QA Status
FIXED ✅

---

Issue 7: (Admin) Cannot upload new lookbooks in the gallery

Description
When an admin attempts to upload a new lookbook image in gallery management, the backend throws a `NullPointerException` (`Cannot invoke "java.time.LocalDateTime.toString()" because the return value of "com.prettynails.entity.Gallery.getCreatedAt()" is null`).

Expected Result
Admins should be able to upload new lookbook images cleanly and have them immediately appear on `/admin/gallery` and the public `/gallery`.

Actual Result
Uploading a new lookbook fails with `java.lang.NullPointerException: Cannot invoke "java.time.LocalDateTime.toString()" because the return value of "com.prettynails.entity.Gallery.getCreatedAt()" is null` (`2026-12-05T14:14:52.733+08:00`).

Affected Pages
/admin/gallery
/gallery

QA Status
FIXED ✅

---

Issue 8: (Admin) No inspect feature yet for customer profile, booking history, and loyalty status

Description
On the admin customers management page, there is currently no feature available to inspect an individual customer's profile details, booking history, and loyalty stamp status.

Expected Result
Admins should be able to select and inspect each customer's profile, complete booking history, and loyalty stamp status matching studio records.

Actual Result
The customer inspect feature is missing from the admin customers page.

Affected Pages
/admin/customers

QA Status
FIXED ✅

---

Issue 9: (Admin) Report tab date filters do not work and are not responsive with actual service history data

Description
On the admin reports and analytics page, the date filter controls do not filter the displayed metrics and the charts/summaries do not respond dynamically to actual completed and active service history records.

Expected Result
Selecting date filters should dynamically update charts and summary metrics to accurately reflect completed and active booking and service history data.

Actual Result
Date filters are non-functional and report metrics do not respond to actual service history data.

Affected Pages
/admin/reports

QA Status
FIXED ✅