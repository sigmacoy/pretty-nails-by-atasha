package com.prettynails.service;

import com.prettynails.dto.AdminDtos.*;
import com.prettynails.dto.BookingDtos.BookingDto;
import com.prettynails.dto.BookingDtos.BookingServiceDto;
import com.prettynails.dto.BookingDtos.PaymentDto;
import com.prettynails.dto.BookingDtos.ServiceDto;
import com.prettynails.dto.BookingDtos.ServiceVariantDto;
import com.prettynails.entity.Availability;
import com.prettynails.entity.Booking;
import com.prettynails.entity.CustomerNote;
import com.prettynails.entity.Gallery;
import com.prettynails.entity.LoyaltyCard;
import com.prettynails.entity.Setting;
import com.prettynails.entity.User;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.AvailabilityRepository;
import com.prettynails.repository.BookingRepository;
import com.prettynails.repository.CustomerNoteRepository;
import com.prettynails.repository.GalleryRepository;
import com.prettynails.repository.LoyaltyCardRepository;
import com.prettynails.repository.SettingRepository;
import com.prettynails.repository.UserRepository;
import com.prettynails.util.TimeProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final LoyaltyCardRepository loyaltyCardRepository;
    private final SettingRepository settingRepository;
    private final CustomerNoteRepository customerNoteRepository;
    private final GalleryRepository galleryRepository;
    private final AvailabilityRepository availabilityRepository;
    private final AvailabilityService availabilityService;
    private final TimeProvider timeProvider;
    private final ObjectMapper objectMapper;

    private static final String LOYALTY_SETTINGS_KEY = "loyalty_settings";
    private static final String GENERAL_SETTINGS_KEY = "general_settings";

    /**
     * Get dashboard statistics
     */
    public AdminStatsDto getDashboardStats() {
        long totalCustomers = userRepository.countByRole("CUSTOMER");
        long totalBookings = bookingRepository.count();
        long totalRevenue = bookingRepository.sumTotalPriceByStatus("COMPLETED");
        long pendingBookings = bookingRepository.countByStatus("PENDING");

        YearMonth currentMonth = YearMonth.from(timeProvider.today());
        LocalDate startOfMonth = timeProvider.startOfMonth(currentMonth).toLocalDate();
        LocalDate endOfMonth = timeProvider.endOfMonth(currentMonth).toLocalDate();
        long completedThisMonth = bookingRepository.countByStatusAndAppointmentDateBetween("COMPLETED", startOfMonth, endOfMonth);

        long loyaltyActive = loyaltyCardRepository.countByStampCountGreaterThan(0);

        return AdminStatsDto.builder()
                .totalCustomers(totalCustomers)
                .totalBookings(totalBookings)
                .totalRevenue(totalRevenue)
                .pendingBookings(pendingBookings)
                .completedThisMonth(completedThisMonth)
                .loyaltyActive(loyaltyActive)
                .build();
    }

    /**
     * Get reports for a given period
     */
    @Transactional(readOnly = true)
    public AdminReportsDto getReports(String period) {
        LocalDateTime endDateTime = timeProvider.localNow();
        LocalDate end = endDateTime.toLocalDate();
        LocalDateTime startDateTime;
        LocalDate start;

        String normalized = period != null ? period.trim().toLowerCase() : "this-month";
        switch (normalized) {
            case "today" -> {
                start = end;
                startDateTime = start.atStartOfDay();
            }
            case "this-week", "week" -> {
                startDateTime = endDateTime.minusWeeks(1);
                start = startDateTime.toLocalDate();
            }
            case "last-month" -> {
                LocalDate firstOfLastMonth = end.minusMonths(1).withDayOfMonth(1);
                start = firstOfLastMonth;
                end = firstOfLastMonth.withDayOfMonth(firstOfLastMonth.lengthOfMonth());
                startDateTime = start.atStartOfDay();
                endDateTime = end.atTime(23, 59, 59);
            }
            case "quarter" -> {
                startDateTime = endDateTime.minusMonths(3);
                start = startDateTime.toLocalDate();
            }
            case "this-year", "year" -> {
                start = end.withDayOfYear(1);
                end = end.withDayOfYear(end.lengthOfYear());
                startDateTime = start.atStartOfDay();
            }
            case "this-month", "month" -> {
                start = end.withDayOfMonth(1);
                end = end.withDayOfMonth(end.lengthOfMonth());
                startDateTime = start.atStartOfDay();
            }
            default -> {
                startDateTime = endDateTime.minusMonths(1);
                start = startDateTime.toLocalDate();
            }
        }

        // Revenue in period (from completed bookings)
        Long revenue = bookingRepository.sumTotalPriceByStatusAndDateBetween("COMPLETED", start, end);
        if (revenue == null) revenue = 0L;

        // Completed bookings count in period
        long bookingsCount = bookingRepository.countByStatusAndAppointmentDateBetween("COMPLETED", start, end);

        // Top services in period across completed bookings
        List<Booking> periodBookings = bookingRepository.findByStatusAndAppointmentDateBetween("COMPLETED", start, end);
        Map<String, Long> serviceCounts = periodBookings.stream()
                .flatMap(booking -> booking.getServices().stream())
                .collect(Collectors.groupingBy(
                        bs -> bs.getService() != null ? bs.getService().getName() : "Unknown",
                        Collectors.counting()
                ));

        List<TopServiceDto> topServices = serviceCounts.entrySet().stream()
                .map(e -> TopServiceDto.builder()
                        .serviceName(e.getKey())
                        .count(e.getValue())
                        .build())
                .sorted((a, b) -> Long.compare(b.getCount(), a.getCount()))
                .limit(5)
                .collect(Collectors.toList());

        // Loyalty stats in period
        long stampsIssued = loyaltyCardRepository.countStampsSince(startDateTime);
        long stampsRedeemed = loyaltyCardRepository.countRedeemedStampsSince(startDateTime);

        return AdminReportsDto.builder()
                .period(period)
                .revenue(revenue)
                .bookingsCount(bookingsCount)
                .topServices(topServices)
                .loyaltyStats(LoyaltyStatsDto.builder()
                        .issued(stampsIssued)
                        .redeemed(stampsRedeemed)
                        .build())
                .build();
    }

    /**
     * Get loyalty settings
     */
    public LoyaltySettingsDto getLoyaltySettings() {
        Optional<Setting> setting = settingRepository.findByKey(LOYALTY_SETTINGS_KEY);
        if (setting.isPresent()) {
            try {
                return objectMapper.readValue(setting.get().getValue(), LoyaltySettingsDto.class);
            } catch (Exception e) {
                // Fall back to defaults if parsing fails
            }
        }
        // Return defaults
        return LoyaltySettingsDto.builder()
                .stampsPerService(1)
                .stampsPerAmount(1)
                .amountThreshold(100000) // 1000 PHP in centavos
                .freeServiceReward("Free Nail Set")
                .cardExpiryMonths(12)
                .rewardThreshold(9) // 9 stamps required for free nail set reward
                .build();
    }

    /**
     * Update loyalty settings
     */
    @Transactional
    public LoyaltySettingsDto updateLoyaltySettings(LoyaltySettingsDto settings) {
        // Convert to JSON string using ObjectMapper
        String json;
        try {
            json = objectMapper.writeValueAsString(settings);
        } catch (Exception e) {
            throw new BadRequestException("Failed to serialize loyalty settings");
        }

        Setting setting = settingRepository.findByKey(LOYALTY_SETTINGS_KEY)
                .orElse(Setting.builder().key(LOYALTY_SETTINGS_KEY).description("Loyalty program settings").build());
        setting.setValue(json);
        settingRepository.save(setting);

        return settings;
    }

    /**
     * Get general settings
     */
    public GeneralSettingsDto getGeneralSettings() {
        Optional<Setting> setting = settingRepository.findByKey(GENERAL_SETTINGS_KEY);
        if (setting.isPresent()) {
            try {
                return objectMapper.readValue(setting.get().getValue(), GeneralSettingsDto.class);
            } catch (Exception e) {
                // Fall back to defaults
            }
        }
        // Return defaults
        return GeneralSettingsDto.builder()
                .theme("system")
                .openTime("08:00")
                .closeTime("22:00")
                .slotDuration(30)
                .timezone("Asia/Manila")
                .build();
    }

    /**
     * Update general settings
     */
    @Transactional
    public GeneralSettingsDto updateGeneralSettings(GeneralSettingsDto settings) {
        GeneralSettingsDto previous = getGeneralSettings();
        String json;
        try {
            json = objectMapper.writeValueAsString(settings);
        } catch (Exception e) {
            throw new BadRequestException("Failed to serialize general settings");
        }

        Setting setting = settingRepository.findByKey(GENERAL_SETTINGS_KEY)
                .orElse(Setting.builder().key(GENERAL_SETTINGS_KEY).description("General salon settings").build());
        setting.setValue(json);
        settingRepository.save(setting);

        // Only overwrite the weekly hours when the admin actually changed the booking hours
        boolean hoursChanged = !java.util.Objects.equals(previous.getOpenTime(), settings.getOpenTime())
                || !java.util.Objects.equals(previous.getCloseTime(), settings.getCloseTime());
        if (hoursChanged && settings.getOpenTime() != null && settings.getCloseTime() != null) {
            applyBookingHours(settings.getOpenTime(), settings.getCloseTime());
        }

        return settings;
    }

    /**
     * Copies the booking hours to the weekly schedule, which the availability and booking pages read.
     * Per-date rows with custom hours are left alone.
     */
    private void applyBookingHours(String openTime, String closeTime) {
        var weekly = availabilityService.getWeeklySchedule();
        if (weekly.isEmpty()) {
            return;
        }

        // Update future per-date rows that were still using the old weekly hours
        for (var row : availabilityRepository.findByDateGreaterThanEqual(timeProvider.today())) {
            int dayOfWeek = row.getDate().getDayOfWeek().getValue() % 7;
            boolean usesWeeklyHours = weekly.stream().anyMatch(day ->
                    java.util.Objects.equals(day.getDayOfWeek(), dayOfWeek)
                            && java.util.Objects.equals(day.getStartTime(), row.getStartTime())
                            && java.util.Objects.equals(day.getEndTime(), row.getEndTime()));
            if (usesWeeklyHours) {
                row.setStartTime(openTime);
                row.setEndTime(closeTime);
                availabilityRepository.save(row);
            }
        }

        weekly.forEach(day -> {
            day.setStartTime(openTime);
            day.setEndTime(closeTime);
        });
        availabilityService.updateWeeklySchedule(weekly);
    }

    /**
     * Get paginated customer list with search
     */
    public Page<CustomerListDto> getCustomers(String search, Pageable pageable) {
        List<User> users;
        if (search != null && !search.isBlank()) {
            users = userRepository.searchCustomers(search);
        } else {
            users = userRepository.findByRole("CUSTOMER");
        }

        List<CustomerListDto> dtos = users.stream()
                .map(this::mapToCustomerListDto)
                .collect(Collectors.toList());

        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), dtos.size());
        List<CustomerListDto> pageContent = (start <= end) ? dtos.subList(start, end) : List.of();

        return new PageImpl<>(pageContent, pageable, dtos.size());
    }

    /**
     * Get detailed customer profile, booking history, and loyalty status
     */
    @Transactional(readOnly = true)
    public CustomerDetailDto getCustomerDetail(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        Optional<LoyaltyCard> loyaltyCardOpt = loyaltyCardRepository.findByUserId(userId);
        int stamps = loyaltyCardOpt.map(LoyaltyCard::getStampCount).orElse(0);
        LocalDateTime expiresAt = loyaltyCardOpt.map(LoyaltyCard::getExpiresAt).orElse(null);
        int rewardThreshold = getLoyaltySettings().getRewardThreshold() != null
                ? getLoyaltySettings().getRewardThreshold()
                : 9;

        List<Booking> bookings = bookingRepository.findByUserIdOrderByAppointmentDateDesc(userId);
        List<BookingDto> bookingDtos = bookings.stream()
                .map(this::mapToBookingDto)
                .collect(Collectors.toList());

        long completedCount = bookings.stream()
                .filter(b -> "COMPLETED".equals(b.getStatus()))
                .count();
        long totalSpent = bookings.stream()
                .filter(b -> "COMPLETED".equals(b.getStatus()) && b.getTotalPrice() != null)
                .mapToLong(Booking::getTotalPrice)
                .sum();

        return CustomerDetailDto.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .nickname(user.getNickname())
                .emailVerified(user.getEmailVerified())
                .createdAt(user.getCreatedAt())
                .loyaltyStamps(stamps)
                .rewardThreshold(rewardThreshold)
                .loyaltyCardExpiresAt(expiresAt)
                .totalBookings((long) bookings.size())
                .completedBookings(completedCount)
                .totalSpent(totalSpent)
                .bookings(bookingDtos)
                .build();
    }

    /**
     * Add customer note
     */
    @Transactional
    public CustomerNoteDto addCustomerNote(String userId, String content, String adminId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", adminId));

        CustomerNote note = CustomerNote.builder()
                .userId(userId)
                .adminId(adminId)
                .content(content)
                .nickname(user.getNickname())
                .build();

        note = customerNoteRepository.save(note);

        return mapToCustomerNoteDto(note, admin);
    }

    /**
     * Update customer note
     */
    @Transactional
    public CustomerNoteDto updateCustomerNote(String noteId, String content, String adminId) {
        CustomerNote note = customerNoteRepository.findById(noteId)
                .orElseThrow(() -> new ResourceNotFoundException("CustomerNote", "id", noteId));

        // Verify the note belongs to the admin
        if (!note.getAdminId().equals(adminId)) {
            throw new BadRequestException("You can only update your own notes");
        }

        note.setContent(content);
        note = customerNoteRepository.save(note);

        User admin = userRepository.findById(adminId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", adminId));

        return mapToCustomerNoteDto(note, admin);
    }

    /**
     * Delete customer note
     */
    @Transactional
    public void deleteCustomerNote(String noteId, String adminId) {
        CustomerNote note = customerNoteRepository.findById(noteId)
                .orElseThrow(() -> new ResourceNotFoundException("CustomerNote", "id", noteId));

        // Verify the note belongs to the admin
        if (!note.getAdminId().equals(adminId)) {
            throw new BadRequestException("You can only delete your own notes");
        }

        customerNoteRepository.delete(note);
    }

    private CustomerListDto mapToCustomerListDto(User user) {
        long bookingCount = bookingRepository.countByUserId(user.getId());
        Optional<LoyaltyCard> loyaltyCard = loyaltyCardRepository.findByUserId(user.getId());

        return CustomerListDto.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .createdAt(user.getCreatedAt())
                .bookingCount(bookingCount)
                .loyaltyStamps(loyaltyCard.map(LoyaltyCard::getStampCount).orElse(0))
                .build();
    }

    private CustomerNoteDto mapToCustomerNoteDto(CustomerNote note, User admin) {
        return CustomerNoteDto.builder()
                .id(note.getId())
                .userId(note.getUserId())
                .adminId(note.getAdminId())
                .content(note.getContent())
                .nickname(note.getNickname())
                .createdAt(note.getCreatedAt())
                .updatedAt(note.getUpdatedAt())
                .build();
    }

    /**
     * Get all customer notes for a user
     */
    public List<CustomerNoteDto> getCustomerNotes(String userId) {
        List<CustomerNote> notes = customerNoteRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return notes.stream()
                .map(note -> {
                    User admin = userRepository.findById(note.getAdminId()).orElse(null);
                    return mapToCustomerNoteDto(note, admin);
                })
                .collect(Collectors.toList());
    }

    /**
     * Get revenue report aggregated by period for charting
     */
    public RevenueReportDto getRevenueReport(String period) {
        LocalDateTime endDateTime = timeProvider.localNow();
        LocalDate today = endDateTime.toLocalDate();
        LocalDateTime startDateTime;
        List<RevenueDataPoint> dataPoints;

        String normalized = period != null ? period.trim().toLowerCase() : "month";
        if ("week".equals(normalized) || "this-week".equals(normalized)) {
            // Daily breakdown for last 7 days ending today
            dataPoints = java.util.stream.IntStream.range(0, 7)
                    .mapToObj(i -> {
                        LocalDate day = today.minusDays(6 - i);
                        Long revenue = bookingRepository.sumTotalPriceByStatusAndDateBetween("COMPLETED", day, day);
                        Long count = bookingRepository.countByStatusAndAppointmentDateBetween("COMPLETED", day, day);
                        return RevenueDataPoint.builder()
                                .label(day.toString())
                                .revenue(revenue != null ? revenue : 0L)
                                .bookingsCount(count)
                                .build();
                    })
                    .collect(Collectors.toList());
        } else if ("month".equals(normalized) || "this-month".equals(normalized)) {
            // Daily breakdown for last 30 days ending today
            dataPoints = java.util.stream.IntStream.range(0, 30)
                    .mapToObj(i -> {
                        LocalDate day = today.minusDays(29 - i);
                        Long revenue = bookingRepository.sumTotalPriceByStatusAndDateBetween("COMPLETED", day, day);
                        Long count = bookingRepository.countByStatusAndAppointmentDateBetween("COMPLETED", day, day);
                        return RevenueDataPoint.builder()
                                .label(day.toString())
                                .revenue(revenue != null ? revenue : 0L)
                                .bookingsCount(count)
                                .build();
                    })
                    .collect(Collectors.toList());
        } else if ("quarter".equals(normalized)) {
            startDateTime = endDateTime.minusMonths(3);
            // Weekly breakdown for quarter
            dataPoints = java.util.stream.IntStream.range(0, 12)
                    .mapToObj(i -> {
                        LocalDate weekStart = startDateTime.plusWeeks(i).toLocalDate();
                        LocalDate weekEnd = weekStart.plusWeeks(1);
                        Long revenue = bookingRepository.sumTotalPriceByStatusAndDateBetween("COMPLETED", weekStart, weekEnd);
                        Long count = bookingRepository.countByAppointmentDateBetween(weekStart, weekEnd);
                        return RevenueDataPoint.builder()
                                .label("Week " + (i + 1))
                                .revenue(revenue != null ? revenue : 0L)
                                .bookingsCount(count)
                                .build();
                    })
                    .collect(Collectors.toList());
        } else if ("year".equalsIgnoreCase(period)) {
            startDateTime = endDateTime.minusYears(1);
            // Monthly breakdown for year
            dataPoints = java.util.stream.IntStream.range(0, 12)
                    .mapToObj(i -> {
                        YearMonth ym = YearMonth.from(startDateTime).plusMonths(i);
                        LocalDate monthStart = ym.atDay(1);
                        LocalDate monthEnd = ym.atEndOfMonth();
                        Long revenue = bookingRepository.sumTotalPriceByStatusAndDateBetween("COMPLETED", monthStart, monthEnd);
                        Long count = bookingRepository.countByAppointmentDateBetween(monthStart, monthEnd);
                        return RevenueDataPoint.builder()
                                .label(ym.toString())
                                .revenue(revenue != null ? revenue : 0L)
                                .bookingsCount(count)
                                .build();
                    })
                    .collect(Collectors.toList());
        } else {
            // Default to month
            return getRevenueReport("month");
        }

        Long totalRevenue = dataPoints.stream().mapToLong(RevenueDataPoint::getRevenue).sum();

        return RevenueReportDto.builder()
                .period(period)
                .data(dataPoints)
                .totalRevenue(totalRevenue)
                .build();
    }

    /**
     * Block or unblock a customer
     */
    @Transactional
    public CustomerListDto toggleCustomerBlock(String userId, boolean blocked, String adminId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        // Prevent admin from blocking themselves
        if (userId.equals(adminId)) {
            throw new BadRequestException("Cannot block yourself");
        }

        user.setBlocked(blocked);
        userRepository.save(user);

        return mapToCustomerListDto(user);
    }

    /**
     * Get gallery views report
     */
    public List<GalleryViewDto> getGalleryViewsReport() {
        List<Gallery> galleries = galleryRepository.findAllByOrderByViewCountDesc();
        return galleries.stream()
                .map(g -> GalleryViewDto.builder()
                        .galleryId(g.getId())
                        .title(g.getTitle())
                        .imageUrl(g.getImageUrl())
                        .views(g.getViewCount())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * Admin reschedules a booking (no ownership check, no 24-hour restriction)
     * Checks duration-aware availability to ensure contiguous slots for the booking duration
     */
    @Transactional
    public BookingDto adminRescheduleBooking(String bookingId, com.prettynails.dto.BookingDtos.RescheduleRequest request, String adminId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        // Only PENDING or CONFIRMED bookings can be rescheduled
        String currentStatus = booking.getStatus();
        if (!"PENDING".equals(currentStatus) && !"CONFIRMED".equals(currentStatus)) {
            throw new BadRequestException("Only PENDING or CONFIRMED bookings can be rescheduled. Current status: " + currentStatus);
        }

        // Parse new appointment date and time
        LocalDate newAppointmentDate = LocalDate.parse(request.getAppointmentDate());

        // Check availability for new date
        com.prettynails.entity.Availability availability = availabilityRepository.findByDate(newAppointmentDate).orElse(null);

        if (availability != null && !availability.getIsAvailable()) {
            throw new BadRequestException("The owner is not available on the selected date (marked as holiday or break).");
        }

        // Calculate booking duration from services
        int totalDurationMinutes = booking.getServices().stream()
                .mapToInt(bs -> bs.getService() != null ? bs.getService().getDuration() * bs.getQuantity() : 0)
                .sum();

        // Check duration-aware slot availability using AvailabilityService
        // This ensures there are enough contiguous available slots for the full duration
        if (totalDurationMinutes > 0) {
            List<com.prettynails.dto.AvailabilityDtos.AvailabilitySlotDto> availableSlots =
                    availabilityService.getAvailableSlots(newAppointmentDate, totalDurationMinutes);

            // Check if the requested start time is in the available slots
            boolean slotAvailable = availableSlots.stream()
                    .anyMatch(slot -> slot.getStartTime().equals(request.getStartTime()));

            if (!slotAvailable) {
                throw new BadRequestException("The selected time slot cannot accommodate the full service duration (" + totalDurationMinutes + " minutes). Please choose another time.");
            }
        } else {
            // Fallback: check if new time slot is already booked (excluding current booking)
            if (bookingRepository.existsByAppointmentDateAndStartTimeAndStatusIn(
                    newAppointmentDate, request.getStartTime(), List.of("PENDING", "CONFIRMED"))) {
                // Need to check if it's the same booking (same date and time)
                boolean isSameSlot = booking.getAppointmentDate().equals(newAppointmentDate)
                        && booking.getStartTime().equals(request.getStartTime());
                if (!isSameSlot) {
                    throw new BadRequestException("The selected time slot is not available. Please choose another time.");
                }
            }
        }

        // Check daily max slots for new date
        long existingBookings = bookingRepository.countByAppointmentDateBetweenAndStatusIn(
                newAppointmentDate, newAppointmentDate, List.of("PENDING", "CONFIRMED"));

        int maxSlots = availability != null ? availability.getMaxSlots() : 20;

        // If moving to a different date, check capacity
        if (!booking.getAppointmentDate().equals(newAppointmentDate)) {
            if (existingBookings >= maxSlots) {
                throw new BadRequestException("The selected day has reached its maximum queue capacity (" + maxSlots + " clients max).");
            }
        }

        // Calculate endTime if not provided (use calculated duration or default 3 hours = 180 minutes)
        String endTime = request.getEndTime();
        if (endTime == null || endTime.isEmpty()) {
            int duration = totalDurationMinutes > 0 ? totalDurationMinutes : 180;
            endTime = calculateEndTime(request.getStartTime(), duration);
        }

        // Update booking
        booking.setAppointmentDate(newAppointmentDate);
        booking.setStartTime(request.getStartTime());
        booking.setEndTime(endTime);

        booking = bookingRepository.save(booking);

        return mapToBookingDto(booking);
    }

    private String calculateEndTime(String startTime, int durationMinutes) {
        String[] parts = startTime.split(":");
        int hour = Integer.parseInt(parts[0]);
        int minute = Integer.parseInt(parts[1]);
        int totalMinutes = hour * 60 + minute + durationMinutes;
        int endHour = totalMinutes / 60;
        int endMinute = totalMinutes % 60;
        return String.format("%02d:%02d", endHour, endMinute);
    }

    private BookingDto mapToBookingDto(Booking booking) {
        return BookingDto.builder()
                .id(booking.getId())
                .userId(booking.getUserId())
                .status(booking.getStatus())
                .appointmentDate(booking.getAppointmentDate().toString())
                .startTime(booking.getStartTime())
                .endTime(booking.getEndTime())
                .totalPrice(booking.getTotalPrice())
                .downpayment(booking.getDownpayment())
                .notes(booking.getNotes())
                .inspirationImg(booking.getInspirationImg())
                .inspirationImages(BookingService.parseInspirationImages(booking.getInspirationImages(), booking.getInspirationImg()))
                .createdAt(booking.getCreatedAt() != null ? booking.getCreatedAt().toString() : null)
                .updatedAt(booking.getUpdatedAt() != null ? booking.getUpdatedAt().toString() : null)
                .services(booking.getServices().stream().map(this::mapToBookingServiceDto).collect(Collectors.toList()))
                .payment(booking.getPayment() != null ? mapToPaymentDto(booking.getPayment()) : null)
                .redeemLoyaltyReward(booking.getRedeemLoyaltyReward())
                .build();
    }

    private BookingServiceDto mapToBookingServiceDto(com.prettynails.entity.BookingService bs) {
        return BookingServiceDto.builder()
                .id(bs.getId())
                .serviceId(bs.getServiceId())
                .variantId(bs.getVariantId())
                .quantity(bs.getQuantity())
                .price(bs.getPrice())
                .service(mapToServiceDto(bs.getService()))
                .build();
    }

    private ServiceDto mapToServiceDto(com.prettynails.entity.Service service) {
        return ServiceDto.builder()
                .id(service.getId())
                .name(service.getName())
                .category(service.getCategory())
                .description(service.getDescription())
                .basePrice(service.getBasePrice())
                .duration(service.getDuration())
                .isActive(service.getIsActive())
                .variants(service.getVariants().stream().map(v -> ServiceVariantDto.builder()
                        .id(v.getId())
                        .serviceId(v.getServiceId())
                        .name(v.getName())
                        .price(v.getPrice())
                        .build()).collect(Collectors.toList()))
                .build();
    }

    private PaymentDto mapToPaymentDto(com.prettynails.entity.Payment payment) {
        return PaymentDto.builder()
                .id(payment.getId())
                .bookingId(payment.getBookingId())
                .userId(payment.getUserId())
                .amount(payment.getAmount())
                .status(payment.getStatus())
                .method(payment.getMethod())
                .reference(payment.getReference())
                .proofImageUrl(payment.getProofImageUrl())
                .verifiedAt(payment.getVerifiedAt() != null ? payment.getVerifiedAt().toString() : null)
                .verifiedBy(payment.getVerifiedBy())
                .build();
    }
}