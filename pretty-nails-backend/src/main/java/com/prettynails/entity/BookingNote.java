package com.prettynails.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "booking_notes", indexes = {
        @Index(name = "idx_booking_note_booking_id", columnList = "booking_id"),
        @Index(name = "idx_booking_note_admin_id", columnList = "admin_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingNote {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private String id;

    @Column(name = "booking_id", nullable = false)
    @Builder.Default
    private String bookingId = "";

    @Column(name = "admin_id", nullable = false)
    @Builder.Default
    private String adminId = "";

    @Column(name = "content", nullable = false, length = 2000)
    @Builder.Default
    private String content = "";

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "admin_id", referencedColumnName = "id", insertable = false, updatable = false)
    private User admin;
}