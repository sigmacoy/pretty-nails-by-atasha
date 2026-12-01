package com.prettynails.repository;

import com.prettynails.entity.BookingNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BookingNoteRepository extends JpaRepository<BookingNote, String> {

    List<BookingNote> findByBookingIdOrderByCreatedAtDesc(String bookingId);

    List<BookingNote> findByAdminIdOrderByCreatedAtDesc(String adminId);
}