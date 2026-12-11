package com.prettynails.service;

import com.prettynails.dto.AdminDtos.LoyaltySettingsDto;
import com.prettynails.dto.LoyaltyDtos.*;
import com.prettynails.entity.LoyaltyCard;
import com.prettynails.entity.LoyaltyStamp;
import com.prettynails.entity.Setting;
import com.prettynails.entity.User;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.LoyaltyCardRepository;
import com.prettynails.repository.LoyaltyStampRepository;
import com.prettynails.repository.SettingRepository;
import com.prettynails.repository.UserRepository;
import com.prettynails.util.TimeProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class LoyaltyService {

    private final LoyaltyCardRepository loyaltyCardRepository;
    private final LoyaltyStampRepository loyaltyStampRepository;
    private final UserRepository userRepository;
    private final SettingRepository settingRepository;
    private final TimeProvider timeProvider;
    private final AdminService adminService;
    private final ObjectMapper objectMapper;

    private static final String LOYALTY_TIERS_KEY = "loyalty_tiers";

    /**
     * Get reward threshold (stamps needed for free service).
     * Kept public for BookingService validation at booking creation.
     */
    public int getRewardThreshold() {
        int rewardThreshold = adminService.getLoyaltySettings().getRewardThreshold();
        return rewardThreshold >= 1 ? rewardThreshold : 9;
    }

    /**
     * @deprecated Auto-stamp on booking completion removed. Admin manually adds stamps via adminLoyaltyAction.
     * No-op stub to keep BookingService compilation.
     */
    @Deprecated
    @Transactional
    public int addStampOnBookingCompletion(String bookingId, String userId) {
        log.warn("addStampOnBookingCompletion called but feature disabled. Admin must manually add stamps.");
        return 0;
    }

    /**
     * @deprecated Reward redemption on booking confirmation removed. Admin manually manages stamps via adminLoyaltyAction.
     * No-op stub to keep BookingService compilation.
     */
    @Deprecated
    @Transactional
    public void redeemRewardStamps(String userId, String bookingId, int stampCountToDeduct) {
        log.warn("redeemRewardStamps called but feature disabled. Admin must manually manage reward redemption.");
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
     * Only way to modify stamps - no auto-stamping, no QR scanning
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