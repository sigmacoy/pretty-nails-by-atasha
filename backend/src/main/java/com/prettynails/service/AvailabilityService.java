package com.prettynails.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.prettynails.dto.AvailabilityDtos.*;
import com.prettynails.entity.Availability;
import com.prettynails.entity.Booking;
import com.prettynails.entity.Setting;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.AvailabilityRepository;
import com.prettynails.repository.BookingRepository;
import com.prettynails.repository.SettingRepository;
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

    private static final String WEEKLY_SCHEDULE_KEY = "weekly_working_hours";

    private final AvailabilityRepository availabilityRepository;
    private final BookingRepository bookingRepository;
    private final SettingRepository settingRepository;
    private final ObjectMapper objectMapper;
    private final TimeProvider timeProvider;

    public List<AvailabilityDto> getAvailableDates() {
        return getAvailableDates(false);
    }

    public List<AvailabilityDto> getAvailableDates(boolean includeClosed) {
        LocalDate today = timeProvider.today();
        List<Availability> dates = includeClosed
                ? availabilityRepository.findByDateGreaterThanEqual(today)
                : availabilityRepository.findAvailableDatesFrom(today);
        return dates.stream()
                .map(this::mapToPublicDto)
                .collect(Collectors.toList());
    }

    public List<DayScheduleDto> getWeeklySchedule() {
        if (settingRepository == null) {
            return List.of();
        }
        Optional<Setting> setting = settingRepository.findByKey(WEEKLY_SCHEDULE_KEY);
        if (setting.isPresent()) {
            try {
                return objectMapper.readValue(setting.get().getValue(), new TypeReference<List<DayScheduleDto>>() {});
            } catch (Exception ignored) {
                // Fall back to empty list so frontend uses its defaults
            }
        }
        return List.of();
    }

    @Transactional
    public List<DayScheduleDto> updateWeeklySchedule(List<DayScheduleDto> schedule) {
        if (schedule == null || schedule.isEmpty()) {
            throw new BadRequestException("Weekly schedule cannot be empty");
        }
        for (DayScheduleDto day : schedule) {
            if (Boolean.TRUE.equals(day.getIsOpen())) {
                if (day.getStartTime() == null || day.getEndTime() == null) {
                    throw new BadRequestException("Open days must include start and end times");
                }
                LocalTime start = LocalTime.parse(day.getStartTime());
                LocalTime end = LocalTime.parse(day.getEndTime());
                if (!start.isBefore(end)) {
                    throw new BadRequestException("Start time must be before end time for " + day.getName());
                }
            }
        }

        String json;
        try {
            json = objectMapper.writeValueAsString(schedule);
        } catch (Exception e) {
            throw new BadRequestException("Failed to serialize weekly schedule");
        }

        Setting setting = settingRepository.findByKey(WEEKLY_SCHEDULE_KEY)
                .orElse(Setting.builder().key(WEEKLY_SCHEDULE_KEY).description("Weekly studio operating hours").build());
        setting.setValue(json);
        settingRepository.save(setting);

        // Clear previously auto-synced standard schedule rows from today forward so updated weekly hours apply immediately
        if (availabilityRepository != null && timeProvider != null) {
            List<Availability> standardRows = availabilityRepository.findByDateGreaterThanEqual(timeProvider.today())
                    .stream()
                    .filter(a -> "Closed (standard schedule)".equals(a.getNote())
                            || "Open (standard schedule)".equals(a.getNote()))
                    .collect(Collectors.toList());
            if (!standardRows.isEmpty()) {
                availabilityRepository.deleteAll(standardRows);
            }
        }
        return schedule;
    }

    public List<AvailabilityDto> getAllAvailability() {
        return availabilityRepository.findAll().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public Optional<DayScheduleDto> getWeeklyDaySchedule(LocalDate date) {
        int jsDayOfWeek = date.getDayOfWeek().getValue() % 7;
        return getWeeklySchedule().stream()
                .filter(s -> s.getDayOfWeek() != null && s.getDayOfWeek() == jsDayOfWeek)
                .findFirst();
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

        String startTimeStr;
        String endTimeStr;
        int maxSlots;
        boolean enforceMaxSlots;

        if (availability.isPresent()) {
            Availability avail = availability.get();
            if (!Boolean.TRUE.equals(avail.getIsAvailable())) {
                return List.of();
            }
            startTimeStr = avail.getStartTime();
            endTimeStr = avail.getEndTime();
            maxSlots = avail.getMaxSlots();
            enforceMaxSlots = true;
        } else {
            Optional<DayScheduleDto> weeklyDay = getWeeklyDaySchedule(date);
            if (weeklyDay.isEmpty() || !Boolean.TRUE.equals(weeklyDay.get().getIsOpen())) {
                return List.of();
            }
            DayScheduleDto daySchedule = weeklyDay.get();
            startTimeStr = daySchedule.getStartTime();
            endTimeStr = daySchedule.getEndTime();
            maxSlots = Integer.MAX_VALUE;
            enforceMaxSlots = false;
        }

        List<AvailabilitySlotDto> allSlots = new ArrayList<>();
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("HH:mm");

        // Parse start and end times
        LocalTime startTime = LocalTime.parse(startTimeStr);
        LocalTime endTime = LocalTime.parse(endTimeStr);
        LocalDateTime slotStart = date.atTime(startTime);
        LocalDateTime slotEnd = date.atTime(endTime);

        // Generate 30-minute slots
        int slotDurationMinutes = 30;
        int slotCount = 0;

        // Statuses that make a slot unavailable
        List<String> activeStatuses = List.of("PENDING", "CONFIRMED");

        while (slotStart.plusMinutes(slotDurationMinutes).isBefore(slotEnd.plusMinutes(1))) {
            if (enforceMaxSlots && slotCount >= maxSlots) break;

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
        boolean isAvailable = request.getIsAvailable() != null ? request.getIsAvailable() : true;
        String startTime = (request.getStartTime() != null && !request.getStartTime().isBlank()) ? request.getStartTime() : "08:00";
        String endTime = (request.getEndTime() != null && !request.getEndTime().isBlank()) ? request.getEndTime() : "22:00";
        int maxSlots = request.getMaxSlots() != null ? request.getMaxSlots() : 4;
        String note = request.getNote() != null ? request.getNote() : "";

        Availability availability = availabilityRepository.findByDate(request.getDate())
                .map(existing -> {
                    existing.setIsAvailable(isAvailable);
                    existing.setStartTime(startTime);
                    existing.setEndTime(endTime);
                    existing.setMaxSlots(maxSlots);
                    existing.setNote(note);
                    return existing;
                })
                .orElseGet(() -> Availability.builder()
                        .date(request.getDate())
                        .isAvailable(isAvailable)
                        .startTime(startTime)
                        .endTime(endTime)
                        .maxSlots(maxSlots)
                        .note(note)
                        .build());

        availability = availabilityRepository.saveAndFlush(availability);
        return mapToDto(availability);
    }

    @Transactional
    public AvailabilityDto updateAvailability(String id, AvailabilityRequest request) {
        Availability availability = availabilityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Availability", "id", id));

        availability.setDate(request.getDate());
        availability.setIsAvailable(request.getIsAvailable() != null ? request.getIsAvailable() : true);
        availability.setStartTime((request.getStartTime() != null && !request.getStartTime().isBlank()) ? request.getStartTime() : "08:00");
        availability.setEndTime((request.getEndTime() != null && !request.getEndTime().isBlank()) ? request.getEndTime() : "22:00");
        availability.setMaxSlots(request.getMaxSlots() != null ? request.getMaxSlots() : 4);
        availability.setNote(request.getNote() != null ? request.getNote() : "");

        availability = availabilityRepository.saveAndFlush(availability);
        return mapToDto(availability);
    }

    @Transactional
    public void deleteAvailability(String id) {
        Availability availability = availabilityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Availability", "id", id));
        availabilityRepository.delete(availability);
    }

    private AvailabilityDto mapToPublicDto(Availability a) {
        return AvailabilityDto.builder()
                .id(a.getId())
                .date(a.getDate())
                .isAvailable(a.getIsAvailable())
                .startTime(a.getStartTime())
                .endTime(a.getEndTime())
                .maxSlots(a.getMaxSlots())
                .note(null)
                .createdAt(a.getCreatedAt() != null ? a.getCreatedAt().toString() : null)
                .updatedAt(a.getUpdatedAt() != null ? a.getUpdatedAt().toString() : null)
                .build();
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
                .createdAt(a.getCreatedAt() != null ? a.getCreatedAt().toString() : null)
                .updatedAt(a.getUpdatedAt() != null ? a.getUpdatedAt().toString() : null)
                .build();
    }
}