package com.prettynails.dto;

import lombok.*;
import org.springframework.data.domain.Page;

import java.util.Map;

/**
 * DTOs for Audit Log functionality.
 */
public class AuditDtos {

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AuditLogDto {
        private String id;
        private String userId;
        private String userEmail;
        private String userRole;
        private String action;
        private String entityType;
        private String entityId;
        private String description;
        private Map<String, Object> metadata;
        private String ipAddress;
        private String userAgent;
        private String createdAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class AuditLogPage {
        private java.util.List<AuditLogDto> content;
        private int pageNumber;
        private int pageSize;
        private long totalElements;
        private int totalPages;
        private boolean first;
        private boolean last;
        private boolean empty;

        public static AuditLogPage fromPage(Page<AuditLogDto> page) {
            AuditLogPage result = new AuditLogPage();
            result.setContent(page.getContent());
            result.setPageNumber(page.getNumber());
            result.setPageSize(page.getSize());
            result.setTotalElements(page.getTotalElements());
            result.setTotalPages(page.getTotalPages());
            result.setFirst(page.isFirst());
            result.setLast(page.isLast());
            result.setEmpty(page.isEmpty());
            return result;
        }
    }
}