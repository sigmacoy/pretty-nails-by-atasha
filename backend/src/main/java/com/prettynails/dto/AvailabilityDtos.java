package com.prettynails.dto;

import jakarta.validation.constraints.*;
import lombok.*;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class AvailabilityDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AvailabilityDto {
        private String id;
        private LocalDate date;
        private Boolean isAvailable;
        private String startTime;
        private String endTime;
        private Integer maxSlots;
        private String note;
        private String createdAt;
        private String updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AvailabilityRequest {
        @NotNull
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        private LocalDate date;

        private Boolean isAvailable = true;

        @Builder.Default
        private String startTime = "08:00";

        @Builder.Default
        private String endTime = "22:00";

        @Min(1)
        @Max(20)
        @Builder.Default
        private Integer maxSlots = 4;

        private String note;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AvailabilitySlotDto {
        private String startTime;
        private String endTime;
        private Boolean available;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DayScheduleDto {
        private Integer dayOfWeek;
        private String name;
        private String shortName;
        private Boolean isOpen;
        private String startTime;
        private String endTime;
        private Integer maxSlots;
    }
}