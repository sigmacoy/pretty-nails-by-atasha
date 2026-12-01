package com.prettynails.service;

import com.prettynails.dto.AvailabilityDtos.*;
import com.prettynails.entity.Availability;
import com.prettynails.entity.Booking;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.AvailabilityRepository;
import com.prettynails.repository.BookingRepository;
import com.prettynails.util.TimeProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AvailabilityService {

    private final AvailabilityRepository availabilityRepository;
    private final BookingRepository bookingRepository;
    private final TimeProvider timeProvider;

    public List<AvailabilityDto> getAvailableDates() {
        LocalDate today = timeProvider.today();
        return availabilityRepository.findAvailableDatesFrom(today).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public List<AvailabilityDto> getAllAvailability() {
        return availabilityRepository.findAll().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    /**
     * Get available time slots for a specific date
     * If durationMinutes is provided, only returns slots that can accommodate the full duration
     * (i.e., have enough contiguous available slots)
     */
    public List<AvailabilitySlotDto> getAvailableSlots(LocalDate date) {
        return getAvailableSlots(date, null);
    }

    public List<AvailabilitySlotDto> getAvailableSlots(LocalDate date, Integer durationMinutes) {
        Optional<Availability> availability = availabilityRepository.findByDate(date);

        if (availability.isEmpty() || !availability.get().getIsAvailable()) {
            return List.of();
        }

        Availability avail = availability.get();
        List<AvailabilitySlotDto> allSlots = new ArrayList<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("HH:mm");

        // Parse start and end times
        LocalTime startTime = LocalTime.parse(avail.getStartTime());
        LocalTime endTime = LocalTime.parse(avail.getEndTime());
        LocalDateTime slotStart = date.atTime(startTime);
        LocalDateTime slotEnd = date.atTime(endTime);

        // Generate 30-minute slots
        int slotDurationMinutes = 30;
        int maxSlots = avail.getMaxSlots();
        int slotCount = 0;

        // Statuses that make a slot unavailable
        List<String> activeStatuses = List.of("PENDING", "CONFIRMED");

        while (slotStart.plusMinutes(slotDurationMinutes).isBefore(slotEnd.plusMinutes(1))) {
            if (slotCount >= maxSlots) break;

            String slotStartTime = slotStart.format(formatter);
            String slotEndTime = slotStart.plusMinutes(slotDurationMinutes).format(formatter);

            // Check if any booking overlaps with this 30-minute slot
            // Overlap: booking.startTime < slotEndTime AND booking.endTime > slotStartTime
            boolean isBooked = bookingRepository.existsOverlappingBooking(
                    date, slotStartTime, slotEndTime, activeStatuses);

            allSlots.add(AvailabilitySlotDto.builder()
                    .startTime(slotStartTime)
                    .endTime(slotEndTime)
                    .available(!isBooked)
                    .build());

            slotStart = slotStart.plusMinutes(slotDurationMinutes);
            slotCount++;
        }

        // If duration is specified, filter for slots that can accommodate the full duration
        if (durationMinutes != null && durationMinutes > 0) {
            return filterSlotsForDuration(allSlots, durationMinutes, slotDurationMinutes);
        }

        return allSlots;
    }

    /**
     * Filter slots to only return starting slots that have enough contiguous available slots
     * to accommodate the requested duration
     */
    private List<AvailabilitySlotDto> filterSlotsForDuration(List<AvailabilitySlotDto> allSlots, int durationMinutes, int slotDurationMinutes) {
        int intervalsNeeded = (int) Math.ceil((double) durationMinutes / slotDurationMinutes);
        List<AvailabilitySlotDto> filteredSlots = new ArrayList<>();

        for (int i = 0; i < allSlots.size(); i++) {
            AvailabilitySlotDto slot = allSlots.get(i);

            // Only consider available slots as starting points
            if (!Boolean.TRUE.equals(slot.getAvailable())) continue;

            // Check if we have enough contiguous available slots from this starting point
            boolean hasContiguous = true;
            for (int j = 0; j < intervalsNeeded; j++) {
                int checkIndex = i + j;
                if (checkIndex >= allSlots.size()) {
                    hasContiguous = false;
                    break;
                }
                AvailabilitySlotDto checkSlot = allSlots.get(checkIndex);
                if (!Boolean.TRUE.equals(checkSlot.getAvailable())) {
                    hasContiguous = false;
                    break;
                }
                // Verify time continuity (each slot should be exactly 30 min after previous)
                if (j > 0) {
                    AvailabilitySlotDto prevSlot = allSlots.get(checkIndex - 1);
                    if (!isNextSlot(prevSlot.getStartTime(), checkSlot.getStartTime(), slotDurationMinutes)) {
                        hasContiguous = false;
                        break;
                    }
                }
            }

            if (hasContiguous) {
                filteredSlots.add(slot);
            }
        }

        return filteredSlots;
    }

    /**
     * Check if nextSlotTime is exactly slotDurationMinutes after currentSlotTime
     */
    private boolean isNextSlot(String currentSlotTime, String nextSlotTime, int slotDurationMinutes) {
        try {
            LocalTime current = LocalTime.parse(currentSlotTime);
            LocalTime next = LocalTime.parse(nextSlotTime);
            return current.plusMinutes(slotDurationMinutes).equals(next);
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Get staff schedule (placeholder - returns all availabilities since no staff concept yet)
     */
    public List<AvailabilityDto> getStaffSchedule(String staffId) {
        // Since there's no staff concept in the entity yet, return all available dates
        // In the future, this would filter by staffId
        return availabilityRepository.findAll().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    /**
     * Get bookings for a specific date (for admin to see reserved slots)
     */
    @Transactional(readOnly = true)
    public List<Booking> getBookingsForDate(LocalDate date) {
        return bookingRepository.findByAppointmentDate(date);
    }

    @Transactional
    public AvailabilityDto createAvailability(AvailabilityRequest request) {
        Availability availability = Availability.builder()
                .date(request.getDate())
                .isAvailable(request.getIsAvailable())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .maxSlots(request.getMaxSlots())
                .note(request.getNote())
                .build();

        availability = availabilityRepository.save(availability);
        return mapToDto(availability);
    }

    @Transactional
    public AvailabilityDto updateAvailability(String id, AvailabilityRequest request) {
        Availability availability = availabilityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Availability", "id", id));

        availability.setDate(request.getDate());
        availability.setIsAvailable(request.getIsAvailable());
        availability.setStartTime(request.getStartTime());
        availability.setEndTime(request.getEndTime());
        availability.setMaxSlots(request.getMaxSlots());
        availability.setNote(request.getNote());

        availability = availabilityRepository.save(availability);
        return mapToDto(availability);
    }

    @Transactional
    public void deleteAvailability(String id) {
        Availability availability = availabilityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Availability", "id", id));
        availabilityRepository.delete(availability);
    }

    private AvailabilityDto mapToDto(Availability a) {
        return AvailabilityDto.builder()
                .id(a.getId())
                .date(a.getDate())
                .isAvailable(a.getIsAvailable())
                .startTime(a.getStartTime())
                .endTime(a.getEndTime())
                .maxSlots(a.getMaxSlots())
                .note(a.getNote())
                .createdAt(a.getCreatedAt().toString())
                .updatedAt(a.getUpdatedAt() != null ? a.getUpdatedAt().toString() : null)
                .build();
    }
}