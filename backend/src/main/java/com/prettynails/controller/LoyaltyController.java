package com.prettynails.controller;

import com.prettynails.dto.LoyaltyDtos.*;
import com.prettynails.entity.User;
import com.prettynails.security.CustomUserDetails;
import com.prettynails.service.LoyaltyService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class LoyaltyController extends BaseController {

    private final LoyaltyService loyaltyService;

    // Customer endpoints
    @GetMapping("/loyalty/card")
    public ResponseEntity<LoyaltyCardDto> getLoyaltyCard() {
        User currentUser = getCurrentUser();
        LoyaltyCardDto card = loyaltyService.getLoyaltyCard(currentUser.getId());
        return ResponseEntity.ok(card);
    }

    @GetMapping("/loyalty/stamps")
    public ResponseEntity<List<LoyaltyStampDto>> getStampHistory() {
        User currentUser = getCurrentUser();
        List<LoyaltyStampDto> stamps = loyaltyService.getStampHistory(currentUser.getId());
        return ResponseEntity.ok(stamps);
    }

    @PostMapping("/loyalty/stamp")
    public ResponseEntity<StampResponse> addStampViaQr(@Valid @RequestBody StampRequest request) {
        User currentUser = getCurrentUser();
        // Customer can only stamp their own completed bookings via verified QR
        // The QR code contains the booking ID (e.g., BOOKING:<bookingId>) that the service verifies
        StampResponse response = loyaltyService.addStampViaQr(currentUser.getId(), request.getQrCode());
        return ResponseEntity.ok(response);
    }

    // Staff endpoints (for QR scanner)
    @PreAuthorize("hasRole('ADMIN') or hasRole('STAFF')")
    @PostMapping("/staff/loyalty/stamp")
    public ResponseEntity<StampResponse> addStampViaQrAsStaff(@Valid @RequestBody StampRequest request) {
        // Staff can add stamp using QR code without customer authentication
        // The QR code contains the booking ID
        StampResponse response = loyaltyService.addStampViaQrByBookingId(request.getQrCode());
        return ResponseEntity.ok(response);
    }

    @PreAuthorize("hasRole('ADMIN') or hasRole('STAFF')")
    @PostMapping("/staff/loyalty/scan")
    public ResponseEntity<QrScanResponse> scanQrCode(@Valid @RequestBody StampRequest request) {
        // Staff scans customer's loyalty card QR code
        QrScanResponse response = loyaltyService.scanQrCode(request.getQrCode());
        return ResponseEntity.ok(response);
    }

    @PreAuthorize("hasRole('ADMIN') or hasRole('STAFF')")
    @PostMapping("/staff/loyalty/stamp-after-scan")
    public ResponseEntity<StampResponse> addStampAfterScan(@RequestParam String loyaltyCardId) {
        // Staff adds stamp after successful QR scan
        StampResponse response = loyaltyService.addStampAfterScan(loyaltyCardId);
        return ResponseEntity.ok(response);
    }

    // Admin endpoints
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/loyalty")
    public ResponseEntity<AdminLoyaltyPageResponse> getAllLoyaltyCards(
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable) {
        Page<AdminLoyaltyCardDto> page = loyaltyService.getAllLoyaltyCards(search, pageable);
        AdminLoyaltyPageResponse response = AdminLoyaltyPageResponse.builder()
                .content(page.getContent())
                .number(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .first(page.isFirst())
                .last(page.isLast())
                .build();
        return ResponseEntity.ok(response);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/loyalty")
    public ResponseEntity<LoyaltyActionResponse> adminLoyaltyAction(@Valid @RequestBody LoyaltyActionRequest request) {
        LoyaltyActionResponse response = loyaltyService.adminLoyaltyAction(request);
        return ResponseEntity.ok(response);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/loyalty/tiers")
    public ResponseEntity<LoyaltyTiersDto> getLoyaltyTiers() {
        return ResponseEntity.ok(loyaltyService.getLoyaltyTiers());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/loyalty/tiers")
    public ResponseEntity<LoyaltyTiersDto> updateLoyaltyTiers(@Valid @RequestBody LoyaltyTiersRequest request) {
        return ResponseEntity.ok(loyaltyService.updateLoyaltyTiers(request));
    }
}