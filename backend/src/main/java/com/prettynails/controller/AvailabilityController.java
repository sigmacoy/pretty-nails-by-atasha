package com.prettynails.controller;

import com.prettynails.dto.AvailabilityDtos.*;
import com.prettynails.entity.Booking;
import com.prettynails.service.AvailabilityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AvailabilityController {

    private final AvailabilityService availabilityService;

    @GetMapping("/availability")
    public List<AvailabilityDto> getAvailableDates(
            @RequestParam(defaultValue = "false") boolean includeClosed) {
        return availabilityService.getAvailableDates(includeClosed);
    }

    @GetMapping("/availability/weekly-schedule")
    public List<DayScheduleDto> getWeeklySchedule() {
        return availabilityService.getWeeklySchedule();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/availability/weekly-schedule")
    public ResponseEntity<List<DayScheduleDto>> updateWeeklySchedule(
            @RequestBody List<DayScheduleDto> schedule) {
        return ResponseEntity.ok(availabilityService.updateWeeklySchedule(schedule));
    }

    @GetMapping("/availability/slots")
    public List<AvailabilitySlotDto> getAvailableSlots(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) Integer duration) {
        return availabilityService.getAvailableSlots(date, duration);
    }

    @GetMapping("/availability/staff/{staffId}")
    public List<AvailabilityDto> getStaffSchedule(@PathVariable String staffId) {
        return availabilityService.getStaffSchedule(staffId);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/availability")
    public List<AvailabilityDto> getAllAvailability() {
        return availabilityService.getAllAvailability();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/admin/availability/{date}/bookings")
    public List<Booking> getBookingsForDate(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return availabilityService.getBookingsForDate(date);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/admin/availability")
    public ResponseEntity<AvailabilityDto> createAvailability(@Valid @RequestBody AvailabilityRequest request) {
        return ResponseEntity.ok(availabilityService.createAvailability(request));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/admin/availability/{id}")
    public ResponseEntity<AvailabilityDto> updateAvailability(
            @PathVariable String id,
            @Valid @RequestBody AvailabilityRequest request) {
        return ResponseEntity.ok(availabilityService.updateAvailability(id, request));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/admin/availability/{id}")
    public ResponseEntity<Void> deleteAvailability(@PathVariable String id) {
        availabilityService.deleteAvailability(id);
        return ResponseEntity.noContent().build();
    }
}