package com.prettynails.controller;

import com.prettynails.dto.LoyaltyDtos.*;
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
    @PostMapping("/admin/loyalty/action")
    public ResponseEntity<LoyaltyActionResponse> adminLoyaltyAction(@Valid @RequestBody LoyaltyActionRequest request) {
        LoyaltyActionResponse response = loyaltyService.adminLoyaltyAction(request);
        return ResponseEntity.ok(response);
    }
}