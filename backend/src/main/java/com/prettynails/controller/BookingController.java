package com.prettynails.controller;

import com.prettynails.dto.BookingDtos.*;
import com.prettynails.entity.User;
import com.prettynails.security.CustomUserDetails;
import com.prettynails.service.BookingService;
import com.prettynails.service.NoShowPolicyService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class BookingController extends BaseController {

    private final BookingService bookingService;
    private final NoShowPolicyService noShowPolicyService;

    @PostMapping("/bookings")
    public ResponseEntity<BookingResponse> createBooking(@Valid @RequestBody BookingRequest request) {
        User currentUser = getCurrentUser();
        BookingResponse response = bookingService.createBooking(currentUser, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/bookings")
    public ResponseEntity<List<BookingDto>> getUserBookings() {
        User currentUser = getCurrentUser();
        List<BookingDto> bookings = bookingService.getUserBookings(currentUser.getId());
        return ResponseEntity.ok(bookings);
    }

    @GetMapping("/bookings/{id}")
    public ResponseEntity<BookingDto> getBookingById(@PathVariable String id) {
        User currentUser = getCurrentUser();
        BookingDto booking = bookingService.getBookingById(id);

        // Check if user owns the booking or is admin
        if (!booking.getUserId().equals(currentUser.getId()) && !"ADMIN".equals(currentUser.getRole())) {
            throw new AccessDeniedException("You can only view your own bookings");
        }

        return ResponseEntity.ok(booking);
    }

    @PutMapping("/bookings/{id}/cancel")
    public ResponseEntity<BookingDto> cancelBookingByCustomer(@PathVariable String id) {
        User currentUser = getCurrentUser();
        BookingDto cancelledBooking = bookingService.cancelBookingByCustomer(id, currentUser.getId());
        return ResponseEntity.ok(cancelledBooking);
    }

    @PutMapping("/bookings/{id}/reschedule")
    public ResponseEntity<BookingDto> rescheduleBooking(@PathVariable String id, @Valid @RequestBody RescheduleRequest request) {
        User currentUser = getCurrentUser();
        BookingDto rescheduledBooking = bookingService.rescheduleBooking(id, currentUser.getId(), request);
        return ResponseEntity.ok(rescheduledBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/bookings/{id}/status")
    public ResponseEntity<BookingDto> updateBookingStatus(
            @PathVariable String id,
            @Valid @RequestBody BookingStatusRequest request) {
        BookingDto updatedBooking;
        switch (request.getStatus().toUpperCase()) {
            case "CONFIRMED" -> updatedBooking = bookingService.confirmBooking(id);
            case "COMPLETED" -> updatedBooking = bookingService.completeBooking(id);
            case "CANCELLED" -> updatedBooking = bookingService.cancelBooking(id);
            case "NO_SHOW" -> updatedBooking = bookingService.markNoShow(id);
            default -> throw new IllegalArgumentException("Invalid status: " + request.getStatus());
        }
        return ResponseEntity.ok(updatedBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/bookings/{id}/no-show")
    public ResponseEntity<BookingDto> markNoShow(@PathVariable String id) {
        BookingDto updatedBooking = bookingService.markNoShow(id);
        return ResponseEntity.ok(updatedBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/bookings/{id}/complete")
    public ResponseEntity<BookingDto> completeBooking(
            @PathVariable String id,
            @Valid @RequestBody(required = false) CompleteBookingRequest request) {
        BookingDto completedBooking = bookingService.completeBooking(id, request);
        return ResponseEntity.ok(completedBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/bookings")
    public ResponseEntity<List<BookingDto>> getAllBookings(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "appointmentDate,desc") String sort) {
        LocalDate effectiveStart = start != null ? start : startDate;
        LocalDate effectiveEnd = end != null ? end : endDate;
        List<BookingDto> bookings = bookingService.getAllBookings(
                date, effectiveStart, effectiveEnd, status, search, sort
        );
        return ResponseEntity.ok(bookings);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/bookings/{id}/confirm")
    public ResponseEntity<BookingDto> confirmBooking(@PathVariable String id) {
        BookingDto confirmedBooking = bookingService.confirmBooking(id);
        return ResponseEntity.ok(confirmedBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/bookings/{id}/cancel")
    public ResponseEntity<BookingDto> cancelBooking(@PathVariable String id) {
        BookingDto cancelledBooking = bookingService.cancelBooking(id);
        return ResponseEntity.ok(cancelledBooking);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/users/{userId}/unblock")
    public ResponseEntity<Void> unblockUser(@PathVariable String userId) {
        noShowPolicyService.unblockUser(userId);
        return ResponseEntity.ok().build();
    }
}