package com.prettynails.controller;

import com.prettynails.dto.AdminDtos.*;
import com.prettynails.dto.AuditDtos.AuditLogDto;
import com.prettynails.dto.AuditDtos.AuditLogPage;
import com.prettynails.dto.BookingDtos.BookingDto;
import com.prettynails.dto.BookingDtos.RescheduleRequest;
import com.prettynails.entity.AuditLog;
import com.prettynails.entity.User;
import com.prettynails.security.CustomUserDetails;
import com.prettynails.service.AdminService;
import com.prettynails.service.AuditService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final AuditService auditService;

    private User getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new AccessDeniedException("No authenticated user");
        }
        Object principal = authentication.getPrincipal();
        if (principal instanceof CustomUserDetails customUserDetails) {
            return customUserDetails.getUser();
        }
        if (principal instanceof User user) {
            return user;
        }
        throw new AccessDeniedException("No authenticated user");
    }

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDto> getDashboardStats() {
        return ResponseEntity.ok(adminService.getDashboardStats());
    }

    @GetMapping("/reports")
    public ResponseEntity<AdminReportsDto> getReports(@RequestParam(defaultValue = "month") String period) {
        return ResponseEntity.ok(adminService.getReports(period));
    }

    @GetMapping("/reports/gallery")
    public ResponseEntity<List<GalleryViewDto>> getGalleryViewsReport() {
        return ResponseEntity.ok(adminService.getGalleryViewsReport());
    }

    @GetMapping("/settings")
    public ResponseEntity<LoyaltySettingsDto> getLoyaltySettings() {
        return ResponseEntity.ok(adminService.getLoyaltySettings());
    }

    @PostMapping("/settings")
    public ResponseEntity<LoyaltySettingsDto> updateLoyaltySettings(@Valid @RequestBody LoyaltySettingsDto settings) {
        return ResponseEntity.ok(adminService.updateLoyaltySettings(settings));
    }

    @GetMapping("/settings/general")
    public ResponseEntity<GeneralSettingsDto> getGeneralSettings() {
        return ResponseEntity.ok(adminService.getGeneralSettings());
    }

    @PutMapping("/settings/general")
    public ResponseEntity<GeneralSettingsDto> updateGeneralSettings(@Valid @RequestBody GeneralSettingsDto settings) {
        return ResponseEntity.ok(adminService.updateGeneralSettings(settings));
    }

    @GetMapping("/customers")
    public ResponseEntity<CustomerPageResponse> getCustomers(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable) {
        var page = adminService.getCustomers(search, pageable);
        CustomerPageResponse response = CustomerPageResponse.builder()
                .content(page.getContent())
                .pageNumber(page.getNumber())
                .pageSize(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .first(page.isFirst())
                .last(page.isLast())
                .build();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/customers/{userId}")
    public ResponseEntity<CustomerDetailDto> getCustomerDetail(@PathVariable String userId) {
        return ResponseEntity.ok(adminService.getCustomerDetail(userId));
    }

    @GetMapping("/customers/{userId}/notes")
    public ResponseEntity<List<CustomerNoteDto>> getCustomerNotes(@PathVariable String userId) {
        List<CustomerNoteDto> notes = adminService.getCustomerNotes(userId);
        return ResponseEntity.ok(notes);
    }

    @PostMapping("/customers/{userId}/notes")
    public ResponseEntity<CustomerNoteDto> addCustomerNote(
            @PathVariable String userId,
            @Valid @RequestBody CustomerNoteRequest request) {
        User currentUser = getCurrentUser();
        CustomerNoteDto note = adminService.addCustomerNote(userId, request.getContent(), currentUser.getId());
        return ResponseEntity.ok(note);
    }

    @PutMapping("/customers/notes/{noteId}")
    public ResponseEntity<CustomerNoteDto> updateCustomerNote(
            @PathVariable String noteId,
            @Valid @RequestBody CustomerNoteRequest request) {
        User currentUser = getCurrentUser();
        CustomerNoteDto note = adminService.updateCustomerNote(noteId, request.getContent(), currentUser.getId());
        return ResponseEntity.ok(note);
    }

    @DeleteMapping("/customers/notes/{noteId}")
    public ResponseEntity<Void> deleteCustomerNote(@PathVariable String noteId) {
        User currentUser = getCurrentUser();
        adminService.deleteCustomerNote(noteId, currentUser.getId());
        return ResponseEntity.noContent().build();
    }

    /**
     * Get revenue report for charting (aggregated by period)
     */
    @GetMapping("/reports/revenue")
    public ResponseEntity<RevenueReportDto> getRevenueReport(
            @RequestParam(defaultValue = "month") String period) {
        return ResponseEntity.ok(adminService.getRevenueReport(period));
    }

    /**
     * Block or unblock a customer
     */
    @PatchMapping("/customers/{userId}/block")
    public ResponseEntity<CustomerListDto> toggleCustomerBlock(
            @PathVariable String userId,
            @RequestBody BlockCustomerRequest request) {
        User currentUser = getCurrentUser();
        CustomerListDto customer = adminService.toggleCustomerBlock(userId, request.getBlocked(), currentUser.getId());
        return ResponseEntity.ok(customer);
    }

    /**
     * Admin reschedules a booking
     */
    @PutMapping("/bookings/{bookingId}/reschedule")
    public ResponseEntity<BookingDto> adminRescheduleBooking(
            @PathVariable String bookingId,
            @Valid @RequestBody RescheduleRequest request) {
        User currentUser = getCurrentUser();
        BookingDto booking = adminService.adminRescheduleBooking(bookingId, request, currentUser.getId());
        return ResponseEntity.ok(booking);
    }

    /**
     * Get audit logs with filtering and pagination
     */
    @GetMapping("/audit-logs")
    public ResponseEntity<AuditLogPage> getAuditLogs(
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @PageableDefault(size = 20) Pageable pageable) {
        LocalDateTime start = startDate != null ? LocalDateTime.parse(startDate) : null;
        LocalDateTime end = endDate != null ? LocalDateTime.parse(endDate) : null;
        Page<AuditLog> logs = auditService.getAuditLogs(userId, action, entityType, start, end, pageable);
        Page<AuditLogDto> dtoPage = logs.map(this::mapToAuditLogDto);
        return ResponseEntity.ok(AuditLogPage.fromPage(dtoPage));
    }

    /**
     * Get audit logs for a specific entity
     */
    @GetMapping("/audit-logs/entity")
    public ResponseEntity<List<AuditLogDto>> getEntityAuditLogs(
            @RequestParam String entityType,
            @RequestParam String entityId,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<AuditLog> logs = auditService.getEntityAuditLogs(entityType, entityId, pageable);
        return ResponseEntity.ok(logs.getContent().stream().map(this::mapToAuditLogDto).toList());
    }

    /**
     * Get audit logs for a specific user
     */
    @GetMapping("/audit-logs/user/{userId}")
    public ResponseEntity<AuditLogPage> getUserAuditLogs(
            @PathVariable String userId,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<AuditLog> logs = auditService.getUserAuditLogs(userId, pageable);
        Page<AuditLogDto> dtoPage = logs.map(this::mapToAuditLogDto);
        return ResponseEntity.ok(AuditLogPage.fromPage(dtoPage));
    }

    private AuditLogDto mapToAuditLogDto(AuditLog log) {
        return AuditLogDto.builder()
                .id(log.getId())
                .userId(log.getUserId())
                .userEmail(log.getUserEmail())
                .userRole(log.getUserRole())
                .action(log.getAction())
                .entityType(log.getEntityType())
                .entityId(log.getEntityId())
                .description(log.getDescription())
                .metadata(log.getMetadata())
                .ipAddress(log.getIpAddress())
                .userAgent(log.getUserAgent())
                .createdAt(log.getCreatedAt() != null ? log.getCreatedAt().toString() : null)
                .build();
    }
}