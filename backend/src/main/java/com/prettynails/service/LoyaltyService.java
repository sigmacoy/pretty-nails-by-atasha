package com.prettynails.service;

import com.prettynails.dto.AdminDtos.LoyaltySettingsDto;
import com.prettynails.dto.LoyaltyDtos.*;
import com.prettynails.entity.LoyaltyCard;
import com.prettynails.entity.LoyaltyStamp;
import com.prettynails.entity.Setting;
import com.prettynails.entity.User;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.BookingRepository;
import com.prettynails.repository.LoyaltyCardRepository;
import com.prettynails.repository.LoyaltyStampRepository;
import com.prettynails.repository.SettingRepository;
import com.prettynails.repository.UserRepository;
import com.prettynails.util.TimeProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class LoyaltyService {

    private final LoyaltyCardRepository loyaltyCardRepository;
    private final LoyaltyStampRepository loyaltyStampRepository;
    private final UserRepository userRepository;
    private final BookingRepository bookingRepository;
    private final SettingRepository settingRepository;
    private final TimeProvider timeProvider;
    private final AdminService adminService;
    private final ObjectMapper objectMapper;

    private static final String LOYALTY_TIERS_KEY = "loyalty_tiers";

    /**
     * Adds a stamp to the user's loyalty card when a booking is completed.
     *
     * @param bookingId the ID of the completed booking
     * @param userId the ID of the user
     * @return the updated stamp count
     */
    @Transactional
    public int addStampOnBookingCompletion(String bookingId, String userId) {
        return addStampCore(userId, bookingId, "SERVICE", false).getStampCount();
    }

    /**
     * Core stamp-adding logic shared by all stamp methods.
     * Handles: duplicate check, card get-or-create, increment, timestamps, stamp record creation.
     * Centralizes all five stamp sources: SERVICE, AMOUNT, QR_SCAN, QR_SCAN_STAFF, MANUAL_STAFF.
     *
     * @param userId the user ID
     * @param bookingId the booking ID
     * @param source the logical stamp source (e.g., "SERVICE", "QR_SCAN", "QR_SCAN_STAFF", "MANUAL_STAFF")
     * @param includeRewardThreshold whether to include reward threshold in response
     * @return StampResponse with success, stampCount, and optionally requiredStamps
     */
    private StampResponse addStampCore(String userId, String bookingId, String source, boolean includeRewardThreshold) {
        // Check if stamp already exists for this booking
        if (loyaltyStampRepository.existsByBookingId(bookingId)) {
            LoyaltyCard existingCard = loyaltyCardRepository.findByUserId(userId).orElse(null);
            return StampResponse.builder()
                    .success(false)
                    .stampCount(existingCard != null ? existingCard.getStampCount() : 0)
                    .message("Stamp already exists for this booking")
                    .build();
        }

        // Get or create loyalty card
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId)
                .orElseGet(() -> {
                    LoyaltyCard newCard = LoyaltyCard.builder()
                            .userId(userId)
                            .stampCount(0)
                            .tier("BRONZE")
                            .expiresAt(timeProvider.localNow().plusYears(1))
                            .build();
                    return loyaltyCardRepository.save(newCard);
                });

        // Determine stamp count and effective source: > 1000 PHP (> 100000 centavos) earns 2 stamps with AMOUNT source, otherwise 1 stamp with SERVICE source
        int stampsToAdd = 1;
        LoyaltyStamp.StampSource effectiveSource = LoyaltyStamp.StampSource.SERVICE;
        if (bookingId != null && !bookingId.startsWith("MANUAL:")) {
            var bookingOpt = bookingRepository.findById(bookingId);
            if (bookingOpt.isPresent() && bookingOpt.get().getTotalPrice() != null && bookingOpt.get().getTotalPrice() > 100000) {
                stampsToAdd = 2;
                effectiveSource = LoyaltyStamp.StampSource.AMOUNT;
            }
        }

        // Add stamp(s)
        int newStampCount = (loyaltyCard.getStampCount() != null ? loyaltyCard.getStampCount() : 0) + stampsToAdd;
        LocalDateTime now = timeProvider.localNow();
        loyaltyCard.setStampCount(newStampCount);
        loyaltyCard.setLastStampAt(now);
        loyaltyCard.setExpiresAt(now.plusMonths(12));

        // Update tier based on new stamp count
        String newTier = calculateTier(newStampCount);
        loyaltyCard.setTier(newTier);

        loyaltyCardRepository.save(loyaltyCard);

        // Create stamp record with effective source (maps logical sources to valid enum values)
        // Logical sources: SERVICE, QR_SCAN, QR_SCAN_STAFF, MANUAL_STAFF → SERVICE enum
        // AMOUNT (booking > ₱1000) → AMOUNT enum
        // bookingId kept as original for referential integrity
        LoyaltyStamp stamp = LoyaltyStamp.builder()
                .cardId(loyaltyCard.getId())
                .bookingId(bookingId)
                .earnedAt(now)
                .source(effectiveSource)
                .amount(stampsToAdd)
                .build();
        loyaltyStampRepository.save(stamp);

        StampResponse.StampResponseBuilder builder = StampResponse.builder()
                .success(true)
                .stampCount(newStampCount)
                .message(stampsToAdd > 1 ? stampsToAdd + " stamps added successfully" : "Stamp added successfully");

        if (includeRewardThreshold) {
            builder.requiredStamps(getRewardThreshold());
        }

        return builder.build();
    }

    /**
     * Returns configured reward threshold with 9 stamps as studio default.
     */
    public int getRewardThreshold() {
        int rewardThreshold = adminService.getLoyaltySettings().getRewardThreshold();
        return rewardThreshold >= 1 ? rewardThreshold : 9;
    }

    /**
     * Calculate tier based on stamp count
     */
    private String calculateTier(int stampCount) {
        LoyaltyTiersDto tiers = getLoyaltyTiers();
        if (tiers.getTiers() != null) {
            for (LoyaltyTierDto tier : tiers.getTiers()) {
                if (stampCount >= tier.getMinStamps() && (tier.getMaxStamps() == null || stampCount <= tier.getMaxStamps())) {
                    return tier.getName();
                }
            }
        }
        // Default fallback
        if (stampCount >= 8) return "GOLD";
        if (stampCount >= 4) return "SILVER";
        return "BRONZE";
    }

    /**
     * Get next reward info based on current stamp count
     */
    private LoyaltyCardDto.LoyaltyCardDtoBuilder addRewardInfo(LoyaltyCardDto.LoyaltyCardDtoBuilder builder, int stampCount) {
        LoyaltyTiersDto tiers = getLoyaltyTiers();
        LoyaltySettingsDto settings = adminService.getLoyaltySettings();

        if (tiers.getTiers() != null) {
            // Find current tier and next tier
            LoyaltyTierDto currentTier = null;
            LoyaltyTierDto nextTier = null;

            for (LoyaltyTierDto tier : tiers.getTiers()) {
                if (stampCount >= tier.getMinStamps() && (tier.getMaxStamps() == null || stampCount <= tier.getMaxStamps())) {
                    currentTier = tier;
                }
                if (tier.getMinStamps() > stampCount && (nextTier == null || tier.getMinStamps() < nextTier.getMinStamps())) {
                    nextTier = tier;
                }
            }

            if (currentTier != null) {
                builder.tier(currentTier.getName());
            }

            if (nextTier != null) {
                builder.nextReward(nextTier.getRewards() != null && !nextTier.getRewards().isEmpty()
                        ? nextTier.getRewards().get(0)
                        : "Free Service");
                builder.stampsToNextReward(nextTier.getMinStamps() - stampCount);
            } else if (currentTier != null && currentTier.getRewards() != null && !currentTier.getRewards().isEmpty()) {
                // At highest tier, show next reward from current tier if available
                builder.nextReward(currentTier.getRewards().get(0));
                int rewardThreshold = settings.getRewardThreshold() > 0 ? settings.getRewardThreshold() : 9;
                builder.stampsToNextReward(Math.max(0, rewardThreshold - stampCount));
            }
        }

        return builder;
    }

    /**
     * Generate QR code for loyalty card (base64-encoded placeholder data URL)
     */
    private String generateQrCode(String cardId) {
        String qrData = "LOYALTY_CARD:" + cardId;
        // In production, use a proper QR code library like ZXing
        // For now, return a base64 placeholder that the frontend can render
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(qrData.getBytes());
    }

    /**
     * Parse QR code to extract bookingId and stampType.
     * Supported formats:
     * - "BOOKING:<bookingId>"
     * - "BOOKING:<bookingId>:<stampType>"
     * - "<bookingId>:<stampType>[:<timestamp>]"
     * - "LOYALTY_CARD:<cardId>" (for staff scanner)
     */
    private ParsedQr parseQrCode(String qrCode) {
        String trimmedQr = qrCode.trim();
        String bookingId;
        String stampType = "SERVICE";

        if (trimmedQr.startsWith("BOOKING:")) {
            String afterPrefix = trimmedQr.substring("BOOKING:".length()).trim();
            if (afterPrefix.isEmpty()) {
                throw new BadRequestException("Invalid QR code format");
            }
            if (afterPrefix.contains(":")) {
                String[] subParts = afterPrefix.split(":", 2);
                bookingId = subParts[0];
                if (subParts.length > 1 && !subParts[1].isBlank()) {
                    stampType = subParts[1];
                }
            } else {
                bookingId = afterPrefix;
            }
        } else if (trimmedQr.startsWith("LOYALTY_CARD:")) {
            // Staff scanner QR format
            bookingId = trimmedQr.substring("LOYALTY_CARD:".length()).trim();
            stampType = "LOYALTY_CARD";
        } else {
            String[] parts = trimmedQr.split(":");
            if (parts.length < 2) {
                throw new BadRequestException("Invalid QR code format");
            }
            bookingId = parts[0];
            stampType = parts[1];
        }

        return new ParsedQr(bookingId, stampType);
    }

    private record ParsedQr(String bookingId, String stampType) {}

    /**
     * Get user's loyalty card (creates one if it doesn't exist)
     */
    public LoyaltyCardDto getLoyaltyCard(String userId) {
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId)
                .orElseGet(() -> {
                    LoyaltyCard newCard = LoyaltyCard.builder()
                            .userId(userId)
                            .stampCount(0)
                            .tier("BRONZE")
                            .expiresAt(timeProvider.localNow().plusYears(1))
                            .build();
                    return loyaltyCardRepository.save(newCard);
                });

        // Generate QR code if not present
        if (loyaltyCard.getQrCode() == null || loyaltyCard.getQrCode().isBlank()) {
            loyaltyCard.setQrCode(generateQrCode(loyaltyCard.getId()));
            loyaltyCardRepository.save(loyaltyCard);
        }

        return mapToLoyaltyCardDto(loyaltyCard);
    }

    /**
     * Get user's stamp history (creates loyalty card if it doesn't exist)
     */
    public List<LoyaltyStampDto> getStampHistory(String userId) {
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId)
                .orElseGet(() -> {
                    LoyaltyCard newCard = LoyaltyCard.builder()
                            .userId(userId)
                            .stampCount(0)
                            .tier("BRONZE")
                            .expiresAt(timeProvider.localNow().plusYears(1))
                            .build();
                    return loyaltyCardRepository.save(newCard);
                });

        List<LoyaltyStamp> stamps = loyaltyStampRepository.findByCardIdOrderByEarnedAtDesc(loyaltyCard.getId());
        return stamps.stream()
                .map(this::mapToLoyaltyStampDto)
                .collect(Collectors.toList());
    }

    /**
     * Add stamp via QR code (customer facing)
     * Supports formats:
     * - "BOOKING:<bookingId>"
     * - "bookingId:stampType:timestamp"
     * Verifies booking existence, ownership, and COMPLETED status before awarding stamp.
     */
    @Transactional
    public StampResponse addStampViaQr(String userId, String qrCode) {
        if (qrCode == null || qrCode.isBlank()) {
            return StampResponse.builder()
                    .success(false)
                    .stampCount(0)
                    .message("Invalid QR code format")
                    .build();
        }

        try {
            ParsedQr parsed = parseQrCode(qrCode);
            String bookingId = parsed.bookingId();

            // Verify booking exists and belongs to this user
            var bookingOpt = bookingRepository.findById(bookingId);
            if (bookingOpt.isEmpty()) {
                return StampResponse.builder()
                        .success(false)
                        .stampCount(0)
                        .message("Booking not found")
                        .build();
            }

            var booking = bookingOpt.get();
            if (!booking.getUserId().equals(userId)) {
                return StampResponse.builder()
                        .success(false)
                        .stampCount(0)
                        .message("Unauthorized: booking does not belong to you")
                        .build();
            }

            // Verify booking is COMPLETED (stamps only for completed services)
            if (!"COMPLETED".equals(booking.getStatus())) {
                return StampResponse.builder()
                        .success(false)
                        .stampCount(0)
                        .message("Stamps can only be earned for completed bookings")
                        .build();
            }

            // Delegate to core stamp engine - logical source QR_SCAN maps to SERVICE/AMOUNT based on amount
            return addStampCore(userId, bookingId, "QR_SCAN", false);
        } catch (BadRequestException e) {
            return StampResponse.builder()
                    .success(false)
                    .stampCount(0)
                    .message(e.getMessage())
                    .build();
        }
    }

    /**
     * Add stamp via QR code by booking ID (staff facing)
     * The QR code contains the booking ID, and staff can add a stamp for that booking
     * without customer authentication.
     *
     * QR Code formats supported:
     * - "BOOKING:<bookingId>"
     * - "bookingId:stampType:timestamp"
     */
    @Transactional
    public StampResponse addStampViaQrByBookingId(String qrCode) {
        if (qrCode == null || qrCode.isBlank()) {
            return StampResponse.builder()
                    .success(false)
                    .stampCount(0)
                    .message("Invalid QR code format")
                    .build();
        }

        try {
            ParsedQr parsed = parseQrCode(qrCode);
            String bookingId = parsed.bookingId();

            // Find the booking to get the user ID
            var bookingOpt = bookingRepository.findById(bookingId);
            if (bookingOpt.isEmpty()) {
                return StampResponse.builder()
                        .success(false)
                        .stampCount(0)
                        .message("Booking not found")
                        .build();
            }

            var booking = bookingOpt.get();

            // Verify booking is COMPLETED (stamps only for completed services)
            if (!"COMPLETED".equals(booking.getStatus())) {
                return StampResponse.builder()
                        .success(false)
                        .stampCount(0)
                        .message("Stamps can only be earned for completed bookings")
                        .build();
            }

            String userId = booking.getUserId();
            // Delegate to core stamp engine - logical source QR_SCAN_STAFF maps to SERVICE/AMOUNT based on amount
            return addStampCore(userId, bookingId, "QR_SCAN_STAFF", true);
        } catch (BadRequestException e) {
            return StampResponse.builder()
                    .success(false)
                    .stampCount(0)
                    .message(e.getMessage())
                    .build();
        }
    }

    /**
     * Staff QR scan - lookup loyalty card by QR code
     */
    public QrScanResponse scanQrCode(String qrCode) {
        if (qrCode == null || qrCode.isBlank()) {
            throw new BadRequestException("Invalid QR code");
        }

        try {
            ParsedQr parsed = parseQrCode(qrCode);

            if ("LOYALTY_CARD".equals(parsed.stampType())) {
                // Direct loyalty card lookup
                String cardId = parsed.bookingId();
                LoyaltyCard loyaltyCard = loyaltyCardRepository.findById(cardId)
                        .orElseThrow(() -> new ResourceNotFoundException("LoyaltyCard", "id", cardId));

                User user = userRepository.findById(loyaltyCard.getUserId()).orElse(null);
                return QrScanResponse.builder()
                        .customerId(loyaltyCard.getUserId())
                        .loyaltyCardId(loyaltyCard.getId())
                        .currentStamps(loyaltyCard.getStampCount())
                        .customerName(user != null ? user.getName() : "Unknown")
                        .tier(loyaltyCard.getTier())
                        .build();
            } else {
                // Booking-based lookup
                String bookingId = parsed.bookingId();
                var bookingOpt = bookingRepository.findById(bookingId);
                if (bookingOpt.isEmpty()) {
                    throw new ResourceNotFoundException("Booking", "id", bookingId);
                }

                var booking = bookingOpt.get();
                LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(booking.getUserId())
                        .orElseGet(() -> {
                            LoyaltyCard newCard = LoyaltyCard.builder()
                                    .userId(booking.getUserId())
                                    .stampCount(0)
                                    .tier("BRONZE")
                                    .expiresAt(timeProvider.localNow().plusYears(1))
                                    .build();
                            return loyaltyCardRepository.save(newCard);
                        });

                User user = userRepository.findById(booking.getUserId()).orElse(null);
                return QrScanResponse.builder()
                        .customerId(booking.getUserId())
                        .loyaltyCardId(loyaltyCard.getId())
                        .currentStamps(loyaltyCard.getStampCount())
                        .customerName(user != null ? user.getName() : "Unknown")
                        .tier(loyaltyCard.getTier())
                        .build();
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("Failed to scan QR code: " + e.getMessage());
        }
    }

    /**
     * Staff add stamp after QR scan
     */
    @Transactional
    public StampResponse addStampAfterScan(String loyaltyCardId) {
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findById(loyaltyCardId)
                .orElseThrow(() -> new ResourceNotFoundException("LoyaltyCard", "id", loyaltyCardId));

        String userId = loyaltyCard.getUserId();
        // Use a unique booking ID for manual stamps (UUID to prevent collision)
        String manualBookingId = "MANUAL:" + java.util.UUID.randomUUID();

        // Delegate to core stamp engine - logical source MANUAL_STAFF maps to SERVICE (manual stamps are always 1)
        return addStampCore(userId, manualBookingId, "MANUAL_STAFF", true);
    }

    /**
     * Deducts stamps when a loyalty reward is redeemed on booking confirmation.
     * Executes during booking CONFIRM, not completion.
     * Deducts exactly rewardThreshold (default 9).
     * Prevents negative stamp counts.
     * Creates a negative LoyaltyStamp record with source REWARD_REDEMPTION.
     * Recalculates tier and preserves zero-downpayment behavior.
     * Prevents duplicate redemption for the same booking.
     *
     * @param userId the user ID
     * @param bookingId the booking ID
     * @param stampCountToDeduct deprecated - reward threshold is now obtained internally via getRewardThreshold()
     */
    @Transactional
    public void redeemRewardStamps(String userId, String bookingId, int stampCountToDeduct) {
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("LoyaltyCard", "userId", userId));

        // Check for duplicate redemption on this booking (using existing repository methods)
        List<LoyaltyStamp> existingStamps = loyaltyStampRepository.findByCardId(loyaltyCard.getId());
        boolean alreadyRedeemed = existingStamps.stream()
                .anyMatch(s -> bookingId.equals(s.getBookingId()) && s.getSource() == LoyaltyStamp.StampSource.REWARD_REDEMPTION);
        if (alreadyRedeemed) {
            return; // Already redeemed for this booking, idempotent
        }

        int rewardThreshold = getRewardThreshold();
        int current = loyaltyCard.getStampCount() != null ? loyaltyCard.getStampCount() : 0;
        int newCount = Math.max(0, current - rewardThreshold);
        loyaltyCard.setStampCount(newCount);

        // Recalculate tier after deduction
        String newTier = calculateTier(newCount);
        loyaltyCard.setTier(newTier);

        loyaltyCardRepository.save(loyaltyCard);

        LoyaltyStamp redemptionStamp = LoyaltyStamp.builder()
                .cardId(loyaltyCard.getId())
                .bookingId(bookingId)
                .earnedAt(timeProvider.localNow())
                .source(LoyaltyStamp.StampSource.REWARD_REDEMPTION)
                .amount(-rewardThreshold)
                .build();
        loyaltyStampRepository.save(redemptionStamp);
    }

    /**
     * Get all loyalty cards for admin (with pagination and search)
     * Excludes users with ADMIN role
     * Uses database-level filtering and pagination for scalability
     */
    public Page<AdminLoyaltyCardDto> getAllLoyaltyCards(String search, Pageable pageable) {
        Page<LoyaltyCard> cardPage = loyaltyCardRepository.findCustomerCardsWithSearch(search, pageable);
        return cardPage.map(this::mapToAdminLoyaltyCardDto);
    }

    /**
     * Admin loyalty actions (add/remove/reset/extend stamps)
     * Consolidates ADD_STAMP, REMOVE_STAMP, RESET, and EXTEND.
     * Preserves each action's existing expiry logic.
     * Recalculates tier and returns the updated card and message.
     */
    @Transactional
    public LoyaltyActionResponse adminLoyaltyAction(LoyaltyActionRequest request) {
        LoyaltyCard loyaltyCard = loyaltyCardRepository.findByUserId(request.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("LoyaltyCard", "userId", request.getUserId()));

        User user = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", request.getUserId()));

        String message;
        switch (request.getAction()) {
            case ADD_STAMP -> {
                int amount = request.getAmount() != null ? request.getAmount() : 1;
                loyaltyCard.setStampCount(loyaltyCard.getStampCount() + amount);
                loyaltyCard.setLastStampAt(timeProvider.localNow());
                loyaltyCard.setExpiresAt(timeProvider.localNow().plusMonths(12));
                message = amount + " stamp(s) added";
            }
            case REMOVE_STAMP -> {
                int amount = request.getAmount() != null ? request.getAmount() : 1;
                int newCount = Math.max(0, loyaltyCard.getStampCount() - amount);
                loyaltyCard.setStampCount(newCount);
                if (newCount > 0) {
                    loyaltyCard.setLastStampAt(timeProvider.localNow());
                    loyaltyCard.setExpiresAt(timeProvider.localNow().plusMonths(12));
                }
                message = amount + " stamp(s) removed";
            }
            case RESET -> {
                loyaltyCard.setStampCount(0);
                loyaltyCard.setLastStampAt(null);
                loyaltyCard.setExpiresAt(timeProvider.localNow().plusYears(1));
                message = "Loyalty card reset";
            }
            case EXTEND -> {
                int months = request.getAmount() != null ? request.getAmount() : 12;
                LocalDateTime base = loyaltyCard.getExpiresAt() != null && loyaltyCard.getExpiresAt().isAfter(timeProvider.localNow())
                        ? loyaltyCard.getExpiresAt()
                        : timeProvider.localNow();
                loyaltyCard.setExpiresAt(base.plusMonths(months));
                message = "Expiry extended by " + months + " month(s)";
            }
            default -> throw new BadRequestException("Unknown action: " + request.getAction());
        }

        // Recalculate tier
        loyaltyCard.setTier(calculateTier(loyaltyCard.getStampCount()));

        loyaltyCardRepository.save(loyaltyCard);

        return LoyaltyActionResponse.builder()
                .success(true)
                .loyaltyCard(mapToAdminLoyaltyCardDto(loyaltyCard, user))
                .message(message)
                .build();
    }

    /**
     * Get loyalty tiers configuration
     */
    public LoyaltyTiersDto getLoyaltyTiers() {
        Optional<Setting> setting = settingRepository.findByKey(LOYALTY_TIERS_KEY);
        if (setting.isPresent()) {
            try {
                return objectMapper.readValue(setting.get().getValue(), LoyaltyTiersDto.class);
            } catch (Exception e) {
                // Fall back to defaults
            }
        }
        // Return defaults
        return LoyaltyTiersDto.builder()
                .tiers(List.of(
                        LoyaltyTierDto.builder()
                                .name("BRONZE")
                                .minStamps(0)
                                .maxStamps(3)
                                .rewards(List.of())
                                .color("#CD7F32")
                                .build(),
                        LoyaltyTierDto.builder()
                                .name("SILVER")
                                .minStamps(4)
                                .maxStamps(7)
                                .rewards(List.of("Priority Booking"))
                                .color("#C0C0C0")
                                .build(),
                        LoyaltyTierDto.builder()
                                .name("GOLD")
                                .minStamps(8)
                                .maxStamps(null)
                                .rewards(List.of("Free Nail Set", "Free Gel Upgrade"))
                                .color("#FFD700")
                                .build()
                ))
                .build();
    }

    /**
     * Update loyalty tiers configuration
     * Preserves Bronze/Silver/Gold configuration updates, including thresholds, rewards, and colors.
     * Serializes configuration to JSON and saves it in the settings table.
     * Recalculates all existing loyalty cards and batch-saves the results.
     */
    @Transactional
    public LoyaltyTiersDto updateLoyaltyTiers(LoyaltyTiersRequest request) {
        LoyaltyTiersDto tiersDto = LoyaltyTiersDto.builder()
                .tiers(request.getTiers() != null ? request.getTiers() : new ArrayList<>())
                .build();

        String json;
        try {
            json = objectMapper.writeValueAsString(tiersDto);
        } catch (Exception e) {
            throw new BadRequestException("Failed to serialize loyalty tiers");
        }

        Setting setting = settingRepository.findByKey(LOYALTY_TIERS_KEY)
                .orElse(Setting.builder().key(LOYALTY_TIERS_KEY).description("Loyalty tiers configuration").build());
        setting.setValue(json);
        settingRepository.save(setting);

        // Update tiers for all existing loyalty cards
        List<LoyaltyCard> allCards = loyaltyCardRepository.findAll();
        for (LoyaltyCard card : allCards) {
            int stampCount = card.getStampCount() != null ? card.getStampCount() : 0;
            card.setTier(calculateTier(stampCount));
        }
        loyaltyCardRepository.saveAll(allCards);

        return tiersDto;
    }

    private LoyaltyCardDto mapToLoyaltyCardDto(LoyaltyCard card) {
        LoyaltyCardDto.LoyaltyCardDtoBuilder builder = LoyaltyCardDto.builder()
                .id(card.getId())
                .userId(card.getUserId())
                .stampCount(card.getStampCount())
                .qrCode(card.getQrCode())
                .lastStampAt(card.getLastStampAt())
                .expiresAt(card.getExpiresAt());

        // Add tier and reward info
        int stampCount = card.getStampCount() != null ? card.getStampCount() : 0;
        addRewardInfo(builder, stampCount);

        return builder.build();
    }

    private LoyaltyStampDto mapToLoyaltyStampDto(LoyaltyStamp stamp) {
        return LoyaltyStampDto.builder()
                .id(stamp.getId())
                .cardId(stamp.getCardId())
                .bookingId(stamp.getBookingId())
                .earnedAt(stamp.getEarnedAt())
                .source(stamp.getSource().name())
                .amount(stamp.getAmount())
                .build();
    }

    private AdminLoyaltyCardDto mapToAdminLoyaltyCardDto(LoyaltyCard card) {
        User user = userRepository.findById(card.getUserId()).orElse(null);
        return mapToAdminLoyaltyCardDto(card, user);
    }

    private AdminLoyaltyCardDto mapToAdminLoyaltyCardDto(LoyaltyCard card, User user) {
        return AdminLoyaltyCardDto.builder()
                .id(card.getId())
                .userId(card.getUserId())
                .userName(user != null ? user.getName() : "Unknown")
                .userEmail(user != null ? user.getEmail() : "Unknown")
                .stampCount(card.getStampCount())
                .tier(card.getTier())
                .lastStampAt(card.getLastStampAt())
                .expiresAt(card.getExpiresAt())
                .build();
    }
}