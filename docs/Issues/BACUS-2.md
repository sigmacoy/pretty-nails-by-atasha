Issue 1: (Customer) Clicking on gallery images triggers an infinite loading state

Description
When a user clicks on an image in the gallery, the frontend triggers an infinite loading spinner/state instead of displaying the image preview or modal cleanly (Low Priority).

Expected Result
Clicking on a gallery image should load and display the selected design preview smoothly without getting stuck in a continuous loading state.

Actual Result
Clicking on gallery images triggers an infinite loading state on the frontend.

Affected Pages
/gallery

QA Status: FIXED ✅


Issue 2: (Admin) Bookings appointment filter does not filter properly and misorders bookings

Description
On the admin bookings management page, using the appointment filter fails to filter records accurately and disrupts the expected ordering of the bookings list.

Expected Result
Applying appointment filters on the admin bookings page should display only the matching appointments in their proper chronological or configured order.

Actual Result
The appointment filter does not filter bookings properly and orders the booking entries incorrectly.

Affected Pages
/admin/bookings

QA Status: FIXED ✅

Issue 3: (Admin) Completed bookings do not dynamically update in the reports chart

Description
While the reports analytics chart renders metrics for records inserted directly via SQL, bookings marked as "Completed" through the admin application workflow do not properly update or reflect in the reports chart.

Expected Result
Any booking marked as completed via the admin interface should immediately aggregate and update accurately in the reports and analytics charts.

Actual Result
The reports chart reflects SQL-seeded data, but bookings marked completed through the app do not update the chart properly.

Affected Pages
/admin/reports
/admin/bookings

QA Status: FIXED ✅


Issue 4: (Admin) Updating service prices fails with Hibernate JpaSystemException on Service.variants

Description
When an admin attempts to update a service's price on the admin services management page, the backend throws a JpaSystemException (A collection with orphan deletion was no longer referenced by the owning entity instance: com.prettynails.entity.Service.variants), preventing the price change from saving (Regression from Issue 6).

Expected Result
Admins should be able to update service prices cleanly without Hibernate orphan-deletion collection reference errors, and changes should persist and reflect on the customer catalog and booking flow.

Actual Result
Saving service price changes fails with org.springframework.orm.jpa.JpaSystemException: A collection with orphan deletion was no longer referenced by the owning entity instance: com.prettynails.entity.Service.variants (2026-12-08T08:47:59.245+08:00).

Affected Pages
/admin/services
/services
/booking

QA Status: FIXED ✅

