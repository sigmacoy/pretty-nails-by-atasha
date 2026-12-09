package com.prettynails.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.prettynails.dto.BookingDtos.*;
import com.prettynails.dto.ServiceDtos.VariantPriceResponse;
import com.prettynails.entity.Availability;
import com.prettynails.entity.Booking;
import com.prettynails.entity.LoyaltyCard;
import com.prettynails.entity.Payment;
import com.prettynails.entity.ServiceVariant;
import com.prettynails.entity.User;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.AvailabilityRepository;
import com.prettynails.repository.BookingRepository;
import com.prettynails.repository.BookingServiceRepository;
import com.prettynails.repository.BookingSpecification;
import com.prettynails.repository.LoyaltyCardRepository;
import com.prettynails.repository.PaymentRepository;
import com.prettynails.repository.ServiceRepository;
import com.prettynails.repository.ServiceVariantRepository;
import com.prettynails.repository.UserRepository;
import com.prettynails.service.LoyaltyService;
import com.prettynails.service.NoShowPolicyService;
import com.prettynails.service.NotificationService;
import com.prettynails.service.ServiceService;
import com.prettynails.util.TimeProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookingService {

    private final BookingRepository bookingRepository;
    private final BookingServiceRepository bookingServiceRepository;
    private final ServiceRepository serviceRepository;
    private final ServiceVariantRepository serviceVariantRepository;
    private final AvailabilityRepository availabilityRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final LoyaltyCardRepository loyaltyCardRepository;
    private final LoyaltyService loyaltyService;
    private final NoShowPolicyService noShowPolicyService;
    private final NotificationService notificationService;
    private final TimeProvider timeProvider;
    private final ServiceService serviceService;
    private final AvailabilityService availabilityService;

    private static final int DEFAULT_MAX_SLOTS = 4;
    private static final int DEFAULT_DOWNPAYMENT = 10000; // 100 PHP in centavos
    private static final int MAX_INSPIRATION_IMAGES = 5;
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    @Transactional
    public BookingResponse createBooking(User user, BookingRequest request) {
        // 1. Parse appointmentDate
        LocalDate appointmentDate = LocalDate.parse(request.getAppointmentDate());

        // 1a. Enforce one active booking per customer per day
        if (user != null && bookingRepository.existsByUserIdAndAppointmentDateAndStatusIn(
                user.getId(), appointmentDate, List.of("PENDING", "CONFIRMED"))) {
            throw new BadRequestException("You already have an active booking on this date. Only one booking per day is allowed.");
        }

        // 2. Check availability (if not available or holiday -> 400)
        Availability availability = availabilityRepository.findByDate(appointmentDate).orElse(null);

        if (availability != null && !availability.getIsAvailable()) {
            throw new BadRequestException("The owner is not available on this date (marked as holiday or break).");
        }

        java.util.Optional<com.prettynails.dto.AvailabilityDtos.DayScheduleDto> weeklyDay =
                (availability == null && availabilityService != null)
                        ? availabilityService.getWeeklyDaySchedule(appointmentDate)
                        : java.util.Optional.empty();
        if (availability == null && weeklyDay.isPresent() && !Boolean.TRUE.equals(weeklyDay.get().getIsOpen())) {
            throw new BadRequestException("The studio is closed on this date.");
        }

        // 3. Count existing active bookings for that date (PENDING, CONFIRMED)
        long existingBookings = bookingRepository.countByAppointmentDateBetweenAndStatusIn(
                appointmentDate, appointmentDate, List.of("PENDING", "CONFIRMED"));

        // 4. Max slots = availability?.maxSlots : weeklyDay?.maxSlots : 4 (DEFAULT_MAX_SLOTS)
        int maxSlots = availability != null
                ? availability.getMaxSlots()
                : weeklyDay.map(d -> d.getMaxSlots() != null ? d.getMaxSlots() : DEFAULT_MAX_SLOTS).orElse(DEFAULT_MAX_SLOTS);

        // 5. If full -> 400
        if (existingBookings >= maxSlots) {
            throw new BadRequestException("This day has reached its maximum queue capacity (" + maxSlots + " clients max).");
        }

        // 6. Resolve services: find by ID, fallback by name matching (clean/gel/ext/ped)
        List<BookingServiceRequest> serviceRequests = request.getServices();
        List<ResolvedService> resolvedServices = new ArrayList<>();

        for (BookingServiceRequest sr : serviceRequests) {
            com.prettynails.entity.Service service = serviceRepository.findById(sr.getServiceId()).orElse(null);

            if (service == null) {
                // Try to find by name matching (fallback)
                service = findServiceByFallbackName(sr.getServiceId());
            }

            if (service != null) {
                ServiceVariant variant = null;
                if (sr.getVariantId() != null) {
                    final com.prettynails.entity.Service resolvedService = service;
                    variant = serviceVariantRepository.findById(sr.getVariantId())
                            .filter(v -> v.getServiceId().equals(resolvedService.getId()))
                            .or(() -> serviceVariantRepository.findByServiceIdAndName(resolvedService.getId(), sr.getVariantId()))
                            .orElse(service.getVariants().stream().findFirst().orElse(null));
                } else if (!service.getVariants().isEmpty()) {
                    variant = service.getVariants().get(0);
                }

                int price = (variant != null) ? variant.getPrice() : service.getBasePrice();
                String shape = sr.getShape();
                // Calculate price with shape surcharge if shape is provided and variant exists
                if (shape != null && !shape.isBlank() && variant != null) {
                    try {
                        VariantPriceResponse variantPrice = serviceService.calculateVariantPrice(service.getId(), variant.getId(), shape);
                        price = variantPrice.getTotal();
                    } catch (Exception e) {
                        // Fallback to base variant price if calculation fails
                    }
                }
                int duration = service.getDuration() != null ? service.getDuration() : 0;
                resolvedServices.add(new ResolvedService(service.getId(), variant != null ? variant.getId() : null,
                        sr.getQuantity() != null ? sr.getQuantity() : 1, price, shape, duration));
            }
        }

        if (resolvedServices.isEmpty()) {
            com.prettynails.entity.Service defaultService = serviceRepository.findAll().stream().findFirst().orElse(null);
            if (defaultService != null) {
                ServiceVariant variant = defaultService.getVariants().stream().findFirst().orElse(null);
                int duration = defaultService.getDuration() != null ? defaultService.getDuration() : 0;
                resolvedServices.add(new ResolvedService(defaultService.getId(),
                        variant != null ? variant.getId() : null, 1, defaultService.getBasePrice(), null, duration));
            }
        }

        if (resolvedServices.isEmpty()) {
            throw new BadRequestException("No valid services found");
        }

        // 7. Compute endTime server-side from resolved service durations when available
        int totalDurationMinutes = resolvedServices.stream()
                .mapToInt(rs -> rs.duration * rs.quantity)
                .sum();
        String endTime;
        if (totalDurationMinutes > 0) {
            endTime = calculateEndTime(request.getStartTime(), totalDurationMinutes);
        } else {
            endTime = request.getEndTime();
            if (endTime == null || endTime.isEmpty()) {
                endTime = calculateEndTime(request.getStartTime(), 180); // default 3 hours
            }
        }

        // 7a. Enforce operating hours boundary when schedule is defined
        String openTimeStr = availability != null
                ? availability.getStartTime()
                : weeklyDay.map(com.prettynails.dto.AvailabilityDtos.DayScheduleDto::getStartTime).orElse(null);
        String closeTimeStr = availability != null
                ? availability.getEndTime()
                : weeklyDay.map(com.prettynails.dto.AvailabilityDtos.DayScheduleDto::getEndTime).orElse(null);
        if (openTimeStr != null && closeTimeStr != null) {
            LocalTime openTime = LocalTime.parse(openTimeStr);
            LocalTime closeTime = LocalTime.parse(closeTimeStr);
            LocalTime reqStart = LocalTime.parse(request.getStartTime());
            LocalTime reqEnd = LocalTime.parse(endTime);
            if (reqStart.isBefore(openTime) || reqEnd.isAfter(closeTime) || !reqStart.isBefore(reqEnd)) {
                throw new BadRequestException("Selected appointment time is outside studio operating hours (" + openTimeStr + " - " + closeTimeStr + ").");
            }
        }

        // 7b. Check for concurrent/overlapping booking on the time range (race condition & overlap prevention)
        if (bookingRepository.existsByAppointmentDateAndStartTimeAndStatusIn(
                appointmentDate, request.getStartTime(), List.of("PENDING", "CONFIRMED"))
                || bookingRepository.existsOverlappingBooking(
                appointmentDate, request.getStartTime(), endTime, List.of("PENDING", "CONFIRMED"))) {
            throw new BadRequestException("This time slot has just been booked. Please select another time.");
        }

        // 8. Calculate totalPrice server-side (sum of quantity * price for all services)
        int calculatedTotalPrice = resolvedServices.stream()
                .mapToInt(rs -> rs.quantity * rs.price)
                .sum();

        // 7b. endTime already resolved before overlap check

        // 8. Handle loyalty reward redemption validation
        boolean isRedeemingLoyalty = Boolean.TRUE.equals(request.getRedeemLoyaltyReward());
        if (isRedeemingLoyalty) {
            int rewardThreshold = loyaltyService.getRewardThreshold();
            LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new BadRequestException("Customer does not have an active loyalty card to redeem rewards."));
            if (loyaltyCard.getStampCount() == null || loyaltyCard.getStampCount() < rewardThreshold) {
                throw new BadRequestException("Insufficient loyalty stamps. " + rewardThreshold + " stamps are required to redeem a free nail set.");
            }
        }

        // 9. Create Booking (status=PENDING, downpayment default 10000 centavos = ₱100)
        // Use server-calculated totalPrice, ignore client-provided value
        List<String> normalizedInspirationImages = normalizeInspirationImages(
                request.getInspirationImages(),
                request.getInspirationImage()
        );
        String primaryInspirationImg = !normalizedInspirationImages.isEmpty()
                ? normalizedInspirationImages.get(0)
                : null;
        String serializedInspirationImages = serializeInspirationImages(normalizedInspirationImages);

        Booking booking = Booking.builder()
                .userId(user.getId())
                .appointmentDate(appointmentDate)
                .startTime(request.getStartTime())
                .endTime(endTime)
                .totalPrice(calculatedTotalPrice)
                .downpayment(request.getDownpayment() != null ? request.getDownpayment() : DEFAULT_DOWNPAYMENT)
                .notes(request.getNotes())
                .inspirationImg(primaryInspirationImg)
                .inspirationImages(serializedInspirationImages)
                .redeemLoyaltyReward(isRedeemingLoyalty)
                .status("PENDING")
                .build();

        booking = bookingRepository.save(booking);

        // 10. Create BookingService entries
        for (ResolvedService rs : resolvedServices) {
            com.prettynails.entity.BookingService bs = com.prettynails.entity.BookingService.builder()
                    .bookingId(booking.getId())
                    .serviceId(rs.serviceId)
                    .variantId(rs.variantId)
                    .quantity(rs.quantity)
                    .price(rs.price)
                    .shape(rs.shape)
                    .build();
            bookingServiceRepository.save(bs);
        }

        // 11. Create Payment record (status=PAID if waived by loyalty reward or paymentReference provided, else PENDING)
        int effectiveDownpayment = request.getDownpayment() != null ? request.getDownpayment() : DEFAULT_DOWNPAYMENT;
        boolean isDownpaymentWaived = isRedeemingLoyalty && effectiveDownpayment == 0;
        Payment payment = Payment.builder()
                .bookingId(booking.getId())
                .userId(user.getId())
                .amount(effectiveDownpayment)
                .status(isDownpaymentWaived || (request.getPaymentReference() != null && !request.getPaymentReference().isEmpty()) ? "PAID" : "PENDING")
                .method(isDownpaymentWaived ? "LOYALTY_REWARD" : "GCASH")
                .reference(isDownpaymentWaived ? "LOYALTY_REWARD" : request.getPaymentReference())
                .verifiedAt(isDownpaymentWaived || (request.getPaymentReference() != null && !request.getPaymentReference().isEmpty()) ? timeProvider.localNow() : null)
                .build();
        paymentRepository.save(payment);

        return BookingResponse.builder()
                .bookingId(booking.getId())
                .message("Appointment request submitted. Awaiting owner confirmation.")
                .build();
    }

    public List<BookingDto> getUserBookings(String userId) {
        List<Booking> bookings = bookingRepository.findByUserIdOrderByAppointmentDateDesc(userId);
        return bookings.stream().map(this::mapToBookingDto).collect(Collectors.toList());
    }

    @Transactional
    public BookingDto completeBooking(String bookingId) {
        return completeBooking(bookingId, null);
    }

    @Transactional
    public BookingDto completeBooking(String bookingId, CompleteBookingRequest request) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        if (request != null && request.getAdditionalAmount() != null && request.getAdditionalAmount() > 0) {
            int currentTotal = booking.getTotalPrice() != null ? booking.getTotalPrice() : 0;
            booking.setTotalPrice(currentTotal + request.getAdditionalAmount());

            String formattedAmount = String.format("₱%.2f", request.getAdditionalAmount() / 100.0);
            String reason = request.getAdditionalReason() != null ? request.getAdditionalReason().trim() : "";
            String addOnNote = reason.isEmpty()
                    ? String.format("[Add-on +%s]", formattedAmount)
                    : String.format("[Add-on +%s: %s]", formattedAmount, reason);

            String existingNotes = booking.getNotes();
            String updatedNotes = (existingNotes == null || existingNotes.isBlank())
                    ? addOnNote
                    : existingNotes + "\n" + addOnNote;
            if (updatedNotes.length() > 2000) {
                updatedNotes = updatedNotes.substring(0, 2000);
            }
            booking.setNotes(updatedNotes);
        }

        // Update status to COMPLETED
        booking.setStatus("COMPLETED");
        booking = bookingRepository.save(booking);

        // Add loyalty stamp on booking completion unless admin opted out
        if (loyaltyService != null && (request == null || Boolean.TRUE.equals(request.getAddStamp()))) {
            loyaltyService.addStampOnBookingCompletion(bookingId, booking.getUserId());
        }

        sendBookingNotification(
                booking,
                "BOOKING_COMPLETED",
                "Appointment Completed",
                "Your appointment on " + booking.getAppointmentDate() + " is now marked as completed."
        );

        return mapToBookingDto(booking);
    }

    public List<BookingDto> getAllBookings(String status, LocalDate startDate, LocalDate endDate) {
        return getAllBookings(null, startDate, endDate, status, null, "appointmentDate,desc");
    }

    public List<BookingDto> getAllBookings(
            LocalDate date,
            LocalDate startDate,
            LocalDate endDate,
            String status,
            String search,
            String sortParam) {
        String singleStatus = null;
        List<String> statusList = null;
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status.trim())) {
            String[] parts = status.split(",");
            if (parts.length == 1) {
                singleStatus = parts[0].trim().toUpperCase();
            } else {
                statusList = Arrays.stream(parts)
                        .map(String::trim)
                        .filter(s -> !s.isEmpty() && !"ALL".equalsIgnoreCase(s))
                        .map(String::toUpperCase)
                        .toList();
            }
        }

        org.springframework.data.domain.Sort sort = parseAdminBookingSort(sortParam);
        List<Booking> bookings = bookingRepository.findAll(
                BookingSpecification.adminBookings(date, startDate, endDate, singleStatus, statusList, search),
                sort
        );

        // Appointment date sorting is relative to today:
        //  - "upcoming first" (desc): nearest upcoming first, then past ones most-recent first.
        //  - "oldest first" (asc): the exact inverse - farthest scheduled appointment first,
        //    then past ones oldest first.
        if (isAppointmentDateSort(sortParam)) {
            boolean ascending = isAscendingSort(sortParam);
            LocalDate today = timeProvider.today();
            java.util.Comparator<Booking> byDateTime = java.util.Comparator.comparing(Booking::getAppointmentDate)
                    .thenComparing(Booking::getStartTime);
            List<Booking> upcoming = bookings.stream()
                    .filter(b -> !b.getAppointmentDate().isBefore(today))
                    .sorted(ascending ? byDateTime.reversed() : byDateTime)
                    .toList();
            List<Booking> past = bookings.stream()
                    .filter(b -> b.getAppointmentDate().isBefore(today))
                    .sorted(ascending ? byDateTime : byDateTime.reversed())
                    .toList();
            List<Booking> reordered = new ArrayList<>(bookings.size());
            reordered.addAll(upcoming);
            reordered.addAll(past);
            bookings = reordered;
        }

        // COMPLETED bookings always go to the end of the list (regardless of the active sort),
        // ordered sequentially by appointment date and start time.
        List<Booking> activeBookings = bookings.stream()
                .filter(b -> !"COMPLETED".equalsIgnoreCase(b.getStatus()))
                .toList();
        List<Booking> completedBookings = bookings.stream()
                .filter(b -> "COMPLETED".equalsIgnoreCase(b.getStatus()))
                .sorted(java.util.Comparator.comparing(Booking::getAppointmentDate)
                        .thenComparing(Booking::getStartTime))
                .toList();
        List<Booking> grouped = new ArrayList<>(bookings.size());
        grouped.addAll(activeBookings);
        grouped.addAll(completedBookings);
        bookings = grouped;

        return bookings.stream().map(this::mapToBookingDto).collect(Collectors.toList());
    }

    private boolean isAppointmentDateSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank()) {
            return true; // default sort is appointmentDate
        }
        String[] parts = sortParam.split(",");
        String candidate = parts.length >= 1 ? parts[0].trim() : "";
        if (candidate.isEmpty() || !List.of("appointmentDate", "createdAt", "totalPrice", "status", "startTime").contains(candidate)) {
            return true; // falls back to appointmentDate
        }
        return "appointmentDate".equals(candidate);
    }

    private boolean isAscendingSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank()) {
            return false;
        }
        String[] parts = sortParam.split(",");
        return parts.length >= 2 && "asc".equalsIgnoreCase(parts[1].trim());
    }

    private org.springframework.data.domain.Sort parseAdminBookingSort(String sortParam) {
        String field = "appointmentDate";
        org.springframework.data.domain.Sort.Direction direction = org.springframework.data.domain.Sort.Direction.DESC;

        if (sortParam != null && !sortParam.isBlank()) {
            String[] parts = sortParam.split(",");
            if (parts.length >= 1 && !parts[0].isBlank()) {
                String candidate = parts[0].trim();
                if (List.of("appointmentDate", "createdAt", "totalPrice", "status", "startTime").contains(candidate)) {
                    field = candidate;
                }
            }
            if (parts.length >= 2 && "asc".equalsIgnoreCase(parts[1].trim())) {
                direction = org.springframework.data.domain.Sort.Direction.ASC;
            }
        }

        if ("appointmentDate".equals(field)) {
            return org.springframework.data.domain.Sort.by(direction, "appointmentDate")
                    .and(org.springframework.data.domain.Sort.by(direction, "startTime"))
                    .and(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"));
        }
        return org.springframework.data.domain.Sort.by(direction, field)
                .and(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "createdAt"));
    }

    @Transactional
    public BookingDto confirmBooking(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        String currentStatus = booking.getStatus();
        if (!"PENDING".equals(currentStatus)) {
            throw new BadRequestException("Only PENDING bookings can be confirmed. Current status: " + currentStatus);
        }

        // Check for conflicting active bookings on the same date and time slot
        // (excluding the current booking being confirmed)
        if (bookingRepository.existsByAppointmentDateAndStartTimeAndStatusIn(
                booking.getAppointmentDate(), booking.getStartTime(), List.of("PENDING", "CONFIRMED"))) {
            // Need to check if it's the same booking (the one we're confirming)
            // Since we're confirming THIS booking, and it's currently PENDING, the query will find it
            // We need to exclude the current booking ID from the check
            long conflictCount = bookingRepository.countByAppointmentDateAndStartTimeAndStatusInAndIdNot(
                    booking.getAppointmentDate(), booking.getStartTime(), List.of("PENDING", "CONFIRMED"), bookingId);
            if (conflictCount > 0) {
                throw new BadRequestException("Cannot confirm: another PENDING or CONFIRMED booking already holds this date and time slot.");
            }
        }

        booking.setStatus("CONFIRMED");
        booking = bookingRepository.save(booking);

        // If loyalty reward redemption was requested, deduct required stamps on confirmation
        if (Boolean.TRUE.equals(booking.getRedeemLoyaltyReward())) {
            loyaltyService.redeemRewardStamps(booking.getUserId(), booking.getId(), loyaltyService.getRewardThreshold());
        }

        sendBookingNotification(
                booking,
                "BOOKING_CONFIRMED",
                "Booking Confirmed",
                "Your appointment on " + booking.getAppointmentDate() + " at " + booking.getStartTime() + " has been confirmed."
        );

        return mapToBookingDto(booking);
    }

    @Transactional
    public BookingDto cancelBooking(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        String currentStatus = booking.getStatus();
        if (!"PENDING".equals(currentStatus) && !"CONFIRMED".equals(currentStatus)) {
            throw new BadRequestException("Only PENDING or CONFIRMED bookings can be cancelled. Current status: " + currentStatus);
        }

        // Handle payment refund if payment was made
        if (booking.getPayment() != null && "PAID".equals(booking.getPayment().getStatus())) {
            booking.getPayment().setStatus("REFUNDED");
            paymentRepository.save(booking.getPayment());
        }

        booking.setStatus("CANCELLED");
        booking = bookingRepository.save(booking);

        sendBookingNotification(
                booking,
                "BOOKING_CANCELLED",
                "Booking Cancelled",
                "Your appointment on " + booking.getAppointmentDate() + " at " + booking.getStartTime() + " was cancelled."
        );

        return mapToBookingDto(booking);
    }

    @Transactional
    public BookingDto markNoShow(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        String currentStatus = booking.getStatus();
        if (!"CONFIRMED".equals(currentStatus)) {
            throw new BadRequestException("Only CONFIRMED bookings can be marked as NO_SHOW. Current status: " + currentStatus);
        }

        booking.setStatus("NO_SHOW");
        booking = bookingRepository.save(booking);

        // Record no-show for policy enforcement
        noShowPolicyService.recordNoShow(booking.getUserId());

        return mapToBookingDto(booking);
    }

    private com.prettynails.entity.Service findServiceByFallbackName(String serviceId) {
        String idLower = serviceId.toLowerCase();
        if (idLower.contains("clean")) {
            return serviceRepository.findByName("Nail Cleaning").orElse(null);
        } else if (idLower.contains("gel") && !idLower.contains("ext") && !idLower.contains("ped")) {
            return serviceRepository.findByName("Nail Gel").orElse(null);
        } else if (idLower.contains("ext")) {
            return serviceRepository.findByName("Soft Gel Extension").orElse(null);
        } else if (idLower.contains("ped")) {
            return serviceRepository.findByName("Nail Gel Pedicure").orElse(null);
        }
        return serviceRepository.findAll().stream().findFirst().orElse(null);
    }

    private void sendBookingNotification(Booking booking, String type, String title, String message) {
        if (notificationService == null || booking.getUserId() == null) {
            return;
        }
        try {
            notificationService.sendToUser(
                    booking.getUserId(),
                    com.prettynails.dto.NotificationDtos.NotificationEvent.builder()
                            .type(type)
                            .title(title)
                            .message(message)
                            .actionUrl("/my-bookings")
                            .priority(2)
                            .build()
            );
        } catch (Exception ex) {
            // Notification delivery should not roll back booking state transitions
            log.warn("Failed to send booking notification for booking {}: {}", booking.getId(), ex.getMessage());
        }
    }

    private String calculateEndTime(String startTime, int durationMinutes) {
        LocalTime start = LocalTime.parse(startTime);
        return start.plusMinutes(durationMinutes).format(DateTimeFormatter.ofPattern("HH:mm"));
    }

    private BookingDto mapToBookingDto(Booking booking) {
        List<BookingServiceDto> serviceDtos = booking.getServices() != null ?
                booking.getServices().stream()
                        .map(bs -> BookingServiceDto.builder()
                                .id(bs.getId())
                                .bookingId(bs.getBookingId())
                                .serviceId(bs.getServiceId())
                                .variantId(bs.getVariantId())
                                .quantity(bs.getQuantity())
                                .price(bs.getPrice())
                                .shape(bs.getShape())
                                .service(mapToServiceDto(bs.getService()))
                                .build())
                        .collect(Collectors.toList()) : List.of();

        PaymentDto paymentDto = null;
        if (booking.getPayment() != null) {
            Payment p = booking.getPayment();
            paymentDto = PaymentDto.builder()
                    .id(p.getId())
                    .bookingId(p.getBookingId())
                    .userId(p.getUserId())
                    .amount(p.getAmount())
                    .status(p.getStatus())
                    .method(p.getMethod())
                    .reference(p.getReference())
                    .proofImageUrl(p.getProofImageUrl())
                    .verifiedAt(p.getVerifiedAt() != null ? p.getVerifiedAt().toString() : null)
                    .verifiedBy(p.getVerifiedBy())
                    .build();
        }

        List<LoyaltyStampDto> stampDtos = booking.getLoyaltyStamps() != null ?
                booking.getLoyaltyStamps().stream()
                        .map(ls -> LoyaltyStampDto.builder()
                                .earnedAt(ls.getEarnedAt().toString())
                                .source(ls.getSource().name())
                                .amount(ls.getAmount())
                                .build())
                        .collect(Collectors.toList()) : List.of();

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
                .inspirationImages(parseInspirationImages(booking.getInspirationImages(), booking.getInspirationImg()))
                .createdAt(booking.getCreatedAt() != null ? booking.getCreatedAt().toString() : timeProvider.localNow().toString())
                .updatedAt(booking.getUpdatedAt() != null ? booking.getUpdatedAt().toString() : null)
                .services(serviceDtos)
                .payment(paymentDto)
                .loyaltyStamps(stampDtos)
                .redeemLoyaltyReward(booking.getRedeemLoyaltyReward())
                .build();
    }

    private List<String> normalizeInspirationImages(List<String> images, String singleImage) {
        List<String> result = new ArrayList<>();
        if (images != null) {
            for (String img : images) {
                if (img != null && !img.isBlank()) {
                    result.add(img.trim());
                }
            }
        }
        if (result.isEmpty() && singleImage != null && !singleImage.isBlank()) {
            result.add(singleImage.trim());
        }
        if (result.size() > MAX_INSPIRATION_IMAGES) {
            throw new BadRequestException("Maximum of " + MAX_INSPIRATION_IMAGES + " inspiration images allowed.");
        }
        return result;
    }

    private String serializeInspirationImages(List<String> images) {
        if (images == null || images.isEmpty()) {
            return null;
        }
        try {
            return OBJECT_MAPPER.writeValueAsString(images);
        } catch (Exception e) {
            throw new BadRequestException("Failed to process inspiration images.");
        }
    }

    public static List<String> parseInspirationImages(String serialized, String fallbackSingle) {
        if (serialized != null && !serialized.isBlank()) {
            try {
                List<String> parsed = OBJECT_MAPPER.readValue(serialized, new TypeReference<List<String>>() {});
                if (parsed != null && !parsed.isEmpty()) {
                    return parsed;
                }
            } catch (Exception ignored) {
                // Fall back to single image if JSON parsing fails
            }
        }
        if (fallbackSingle != null && !fallbackSingle.isBlank()) {
            return List.of(fallbackSingle);
        }
        return List.of();
    }

    /**
     * Get booking by ID (for both customer and admin)
     */
    public BookingDto getBookingById(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));
        return mapToBookingDto(booking);
    }

    /**
     * Customer cancels their own booking
     */
    @Transactional
    public BookingDto cancelBookingByCustomer(String bookingId, String userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        // Verify ownership
        if (!booking.getUserId().equals(userId)) {
            throw new BadRequestException("You can only cancel your own bookings");
        }

        String currentStatus = booking.getStatus();
        if (!"PENDING".equals(currentStatus) && !"CONFIRMED".equals(currentStatus)) {
            throw new BadRequestException("Only PENDING or CONFIRMED bookings can be cancelled. Current status: " + currentStatus);
        }

        // 24-hour cutoff check - customer cannot cancel within 24 hours of appointment
        String[] timeParts = booking.getStartTime().split(":");
        int hour = Integer.parseInt(timeParts[0]);
        int minute = Integer.parseInt(timeParts[1]);
        LocalDateTime appointmentDateTime = LocalDateTime.of(booking.getAppointmentDate(), java.time.LocalTime.of(hour, minute));

        if (!timeProvider.isAtLeast24HoursInFuture(appointmentDateTime)) {
            throw new BadRequestException("Cancellation requires at least 24 hours notice before the appointment time.");
        }

        // Handle payment refund if payment was made
        if (booking.getPayment() != null && "PAID".equals(booking.getPayment().getStatus())) {
            booking.getPayment().setStatus("REFUNDED");
            paymentRepository.save(booking.getPayment());
        }

        booking.setStatus("CANCELLED");
        booking = bookingRepository.save(booking);

        return mapToBookingDto(booking);
    }

    /**
     * Customer reschedules their own booking
     */
    @Transactional
    public BookingDto rescheduleBooking(String bookingId, String userId, RescheduleRequest request) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking", "id", bookingId));

        // Verify ownership
        if (!booking.getUserId().equals(userId)) {
            throw new BadRequestException("You can only reschedule your own bookings");
        }

        String currentStatus = booking.getStatus();
        if (!"PENDING".equals(currentStatus) && !"CONFIRMED".equals(currentStatus)) {
            throw new BadRequestException("Only PENDING or CONFIRMED bookings can be rescheduled. Current status: " + currentStatus);
        }

        // 24-hour cutoff check - customer cannot reschedule within 24 hours of appointment
        String[] currentTimeParts = booking.getStartTime().split(":");
        int currentHour = Integer.parseInt(currentTimeParts[0]);
        int currentMinute = Integer.parseInt(currentTimeParts[1]);
        LocalDateTime currentAppointmentDateTime = LocalDateTime.of(booking.getAppointmentDate(), java.time.LocalTime.of(currentHour, currentMinute));

        if (!timeProvider.isAtLeast24HoursInFuture(currentAppointmentDateTime)) {
            throw new BadRequestException("Rescheduling requires at least 24 hours notice before the appointment time.");
        }

        // Parse new appointment date and time
        LocalDate newAppointmentDate = LocalDate.parse(request.getAppointmentDate());

        // Check availability for new date
        Availability availability = availabilityRepository.findByDate(newAppointmentDate).orElse(null);

        if (availability != null && !availability.getIsAvailable()) {
            throw new BadRequestException("The owner is not available on the selected date (marked as holiday or break).");
        }

        java.util.Optional<com.prettynails.dto.AvailabilityDtos.DayScheduleDto> weeklyDay =
                (availability == null && availabilityService != null)
                        ? availabilityService.getWeeklyDaySchedule(newAppointmentDate)
                        : java.util.Optional.empty();
        if (availability == null && weeklyDay.isPresent() && !Boolean.TRUE.equals(weeklyDay.get().getIsOpen())) {
            throw new BadRequestException("The studio is closed on this date.");
        }

        // Calculate endTime if not provided (use booked services duration if known, else default 3 hours)
        String endTime = request.getEndTime();
        if (endTime == null || endTime.isEmpty()) {
            int bookedDuration = booking.getServices() != null
                    ? booking.getServices().stream()
                    .mapToInt(bs -> (bs.getService() != null && bs.getService().getDuration() != null ? bs.getService().getDuration() : 0) * (bs.getQuantity() != null ? bs.getQuantity() : 1))
                    .sum()
                    : 0;
            endTime = calculateEndTime(request.getStartTime(), bookedDuration > 0 ? bookedDuration : 180);
        }

        String openTimeStr = availability != null
                ? availability.getStartTime()
                : weeklyDay.map(com.prettynails.dto.AvailabilityDtos.DayScheduleDto::getStartTime).orElse(null);
        String closeTimeStr = availability != null
                ? availability.getEndTime()
                : weeklyDay.map(com.prettynails.dto.AvailabilityDtos.DayScheduleDto::getEndTime).orElse(null);
        if (openTimeStr != null && closeTimeStr != null) {
            LocalTime openTime = LocalTime.parse(openTimeStr);
            LocalTime closeTime = LocalTime.parse(closeTimeStr);
            LocalTime reqStart = LocalTime.parse(request.getStartTime());
            LocalTime reqEnd = LocalTime.parse(endTime);
            if (reqStart.isBefore(openTime) || reqEnd.isAfter(closeTime) || !reqStart.isBefore(reqEnd)) {
                throw new BadRequestException("Selected appointment time is outside studio operating hours (" + openTimeStr + " - " + closeTimeStr + ").");
            }
        }

        // Check if new time slot is already booked or overlaps another active booking (excluding current booking)
        if (bookingRepository.existsByAppointmentDateAndStartTimeAndStatusIn(
                newAppointmentDate, request.getStartTime(), List.of("PENDING", "CONFIRMED"))) {
            boolean isSameSlot = booking.getAppointmentDate().equals(newAppointmentDate)
                    && booking.getStartTime().equals(request.getStartTime());
            if (!isSameSlot) {
                throw new BadRequestException("The selected time slot is not available. Please choose another time.");
            }
        }
        if (bookingRepository.existsOverlappingBookingExcludingId(
                newAppointmentDate, request.getStartTime(), endTime, List.of("PENDING", "CONFIRMED"), bookingId)) {
            throw new BadRequestException("The selected time slot overlaps an existing appointment. Please choose another time.");
        }

        // Check daily max slots for new date
        long existingBookings = bookingRepository.countByAppointmentDateBetweenAndStatusIn(
                newAppointmentDate, newAppointmentDate, List.of("PENDING", "CONFIRMED"));

        int maxSlots = availability != null
                ? availability.getMaxSlots()
                : weeklyDay.map(d -> d.getMaxSlots() != null ? d.getMaxSlots() : DEFAULT_MAX_SLOTS).orElse(DEFAULT_MAX_SLOTS);

        // If moving to a different date, check capacity
        if (!booking.getAppointmentDate().equals(newAppointmentDate)) {
            if (existingBookings >= maxSlots) {
                throw new BadRequestException("The selected day has reached its maximum queue capacity (" + maxSlots + " clients max).");
            }
        }

        // Update booking
        booking.setAppointmentDate(newAppointmentDate);
        booking.setStartTime(request.getStartTime());
        booking.setEndTime(endTime);

        booking = bookingRepository.save(booking);

        return mapToBookingDto(booking);
    }

    private ServiceDto mapToServiceDto(com.prettynails.entity.Service service) {
        if (service == null) return null;
        List<ServiceVariantDto> variantDtos = service.getVariants() != null ?
                service.getVariants().stream()
                        .map(v -> ServiceVariantDto.builder()
                                .id(v.getId())
                                .serviceId(v.getServiceId())
                                .name(v.getName())
                                .price(v.getPrice())
                                .build())
                        .collect(Collectors.toList()) : List.of();

        return ServiceDto.builder()
                .id(service.getId())
                .name(service.getName())
                .category(service.getCategory())
                .description(service.getDescription())
                .basePrice(service.getBasePrice())
                .duration(service.getDuration())
                .isActive(service.getIsActive())
                .variants(variantDtos)
                .build();
    }

    private record ResolvedService(String serviceId, String variantId, int quantity, int price, String shape, int duration) {}
}