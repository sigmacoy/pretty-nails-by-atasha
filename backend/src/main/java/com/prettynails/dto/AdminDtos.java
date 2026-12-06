package com.prettynails.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;

import java.time.LocalDateTime;
import java.util.List;

public class AdminDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AdminStatsDto {
        private Long totalCustomers;
        private Long totalBookings;
        private Long totalRevenue; // in centavos
        private Long pendingBookings;
        private Long completedThisMonth;
        private Long loyaltyActive;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AdminReportsDto {
        private String period;
        private Long revenue; // in centavos
        private Long bookingsCount;
        private List<TopServiceDto> topServices;
        private LoyaltyStatsDto loyaltyStats;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopServiceDto {
        private String serviceName;
        private Long count;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoyaltyStatsDto {
        private Long issued;
        private Long redeemed;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LoyaltySettingsDto {
        @Min(1)
        private Integer stampsPerService;

        @Min(1)
        private Integer stampsPerAmount;

        @Min(1)
        private Integer amountThreshold; // in centavos

        private String freeServiceReward;

        @Min(1)
        private Integer cardExpiryMonths;

        @Min(1)
        private Integer rewardThreshold; // stamps required for free service reward
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomerListDto {
        private String id;
        private String name;
        private String email;
        private String phone;
        private String role;
        private LocalDateTime createdAt;
        private Long bookingCount;
        private Integer loyaltyStamps;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomerDetailDto {
        private String id;
        private String name;
        private String email;
        private String phone;
        private String role;
        private String nickname;
        private LocalDateTime emailVerified;
        private LocalDateTime createdAt;
        private Integer loyaltyStamps;
        private Integer rewardThreshold;
        private LocalDateTime loyaltyCardExpiresAt;
        private Long totalBookings;
        private Long completedBookings;
        private Long totalSpent;
        private List<BookingDtos.BookingDto> bookings;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomerNoteRequest {
        @NotBlank
        private String content;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomerNoteDto {
        private String id;
        private String userId;
        private String adminId;
        private String content;
        private String nickname;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CustomerPageResponse {
        private List<CustomerListDto> content;
        private Integer pageNumber;
        private Integer pageSize;
        private Long totalElements;
        private Integer totalPages;
        private Boolean first;
        private Boolean last;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BlockCustomerRequest {
        @NotNull
        private Boolean blocked;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RevenueReportDto {
        private String period;
        private List<RevenueDataPoint> data;
        private Long totalRevenue;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RevenueDataPoint {
        private String label; // e.g., "Jan", "Feb" or "Week 1", "Week 2"
        private Long revenue; // in centavos
        private Long bookingsCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GalleryViewDto {
        private String galleryId;
        private String title;
        private String imageUrl;
        private Long views;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GeneralSettingsDto {
        private String theme; // "light", "dark", "system"
        private String openTime; // "09:00"
        private String closeTime; // "18:00"
        private Integer slotDuration; // 30, 45, 60
        private String timezone; // "Asia/Manila"
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AuditLogDto {
        private String id;
        private String userId;
        private String userEmail;
        private String userRole;
        private String action;
        private String entityType;
        private String entityId;
        private String description;
        private java.util.Map<String, Object> metadata;
        private String ipAddress;
        private String userAgent;
        private String createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookingNoteRequest {
        @NotBlank
        private String content;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookingNoteDto {
        private String id;
        private String bookingId;
        private String adminId;
        private String adminName;
        private String content;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }
}