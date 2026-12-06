Issue 1: Cancelled booking time slot remains unavailable
Description
After a customer cancels a booking, another customer should be able to book the same time slot. However, the system still displays an error stating that the time slot has already been taken.

The availability page shows that the time slot is available, but the booking page prevents the customer from booking it.

Expected Result
Cancelled time slots should become available for other customers to book.

Actual Result
The system displays a message stating that the time slot has already been taken, even though the previous booking was cancelled.

Affected Pages
/booking
/availability
QA Status
FIXED ✅





Issue 2: Email verification does not work
Description
After creating a new customer account, the email verification process does not work.

Account registration and login are working properly, but email verification is unsuccessful.

Expected Result
Customers should receive an email verification link and successfully verify their email addresses.

Actual Result
The customer cannot verify their email address.

Affected Pages
/register
/verify-email
/email-verify
QA Status
FIXED ✅




Issue 3: Password recovery email is not received
Description
When requesting a password reset, the customer does not receive a password recovery email.

Expected Result
Customers should receive an email containing a password reset link.

Actual Result
No password recovery email is received after submitting the request.

Affected Pages
/forgot-password
/reset-password
QA Status
FIXED ✅




Issue 4: Admin cannot change booking status
Description
When an admin attempts to change a booking's status, the system displays an error message.

Expected Result
Admins should be able to successfully update booking statuses.

Actual Result
The system displays "An unexpected error occurred" when attempting to change the booking status.

Affected Page
/admin/bookings
Related QA Tests
Booking Management (#8)
Booking Completion Checkout (#9)
QA Status
FIXED ✅




Issue 5: Adding a blackout date returns HTTP 500
Description
The Add Blackout Date functionality does not work. When an admin attempts to add a blackout date, the system returns an HTTP 500 error.

Saving the weekly schedule and closed dates works properly.

Expected Result
Admins should be able to successfully add blackout dates, and the changes should reflect on the customer availability and booking pages.

Actual Result
The system displays "Request failed with status code 500".

Affected Page
/admin/availability
QA Status
FIXED ✅




Issue 6: Booking settings are missing
Description
The Studio Settings page does not contain the expected booking configuration options.

Currently, only the following settings are available:

Identity parameters
Reservation deposit guidelines
Dry autoclave sterilization protocols
Loyalty stamp rules
Expected Result
Admins should be able to access and configure the expected general studio details and operational booking rules.

Actual Result
No booking settings or operational booking rules can be found.

Affected Pages
/admin/settings
/admin/settings/general
QA Status
FIXED ✅