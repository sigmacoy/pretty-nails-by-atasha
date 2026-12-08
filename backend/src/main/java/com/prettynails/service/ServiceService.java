package com.prettynails.service;

import com.prettynails.dto.AdminDtos.LoyaltySettingsDto;
import com.prettynails.dto.ServiceDtos.*;
import com.prettynails.entity.ServiceVariant;
import com.prettynails.entity.Setting;
import com.prettynails.exception.BadRequestException;
import com.prettynails.exception.ConflictException;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.BookingRepository;
import com.prettynails.repository.ServiceRepository;
import com.prettynails.repository.ServiceVariantRepository;
import com.prettynails.repository.SettingRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ServiceService {

    private final ServiceRepository serviceRepository;
    private final ServiceVariantRepository variantRepository;
    private final SettingRepository settingRepository;
    private final BookingRepository bookingRepository;
    private final ObjectMapper objectMapper;

    private static final String PRICING_RULES_KEY_PREFIX = "pricing_rules_";

    public List<ServiceDto> getAllServices() {
        return serviceRepository.findAll().stream()
                .map(this::mapToServiceDto)
                .collect(Collectors.toList());
    }

    public List<ServiceDto> getActiveServices() {
        return serviceRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                .map(this::mapToServiceDto)
                .collect(Collectors.toList());
    }

    public List<ServiceDto> getActiveServicesByCategory(String category) {
        return serviceRepository.findByIsActiveTrueAndCategoryOrderByCreatedAtDesc(category).stream()
                .map(this::mapToServiceDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public ServiceDto createService(ServiceRequest request) {
        // Check for duplicate service name
        if (serviceRepository.existsByNameIgnoreCase(request.getName())) {
            throw new ConflictException("Service '" + request.getName() + "' already exists");
        }

        com.prettynails.entity.Service service = com.prettynails.entity.Service.builder()
                .name(request.getName())
                .category(request.getCategory())
                .description(request.getDescription())
                .basePrice(request.getBasePrice())
                .duration(request.getDuration())
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .build();

        service = serviceRepository.save(service);

        if (request.getVariants() != null && !request.getVariants().isEmpty()) {
            for (ServiceVariantRequest vr : request.getVariants()) {
                ServiceVariant variant = ServiceVariant.builder()
                        .serviceId(service.getId())
                        .name(vr.getName())
                        .price(vr.getPrice())
                        .build();
                variantRepository.save(variant);
            }
        }

        return mapToServiceDto(serviceRepository.findById(service.getId()).orElseThrow());
    }

    @Transactional
    public ServiceDto updateService(String id, ServiceRequest request) {
        com.prettynails.entity.Service service = serviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", id));

        // Check for duplicate service name (excluding current service)
        if (!service.getName().equalsIgnoreCase(request.getName())
                && serviceRepository.existsByNameIgnoreCase(request.getName())) {
            throw new ConflictException("Service '" + request.getName() + "' already exists");
        }

        service.setName(request.getName());
        service.setCategory(request.getCategory());
        service.setDescription(request.getDescription());
        service.setBasePrice(request.getBasePrice());
        service.setDuration(request.getDuration());
        service.setIsActive(request.getIsActive() != null ? request.getIsActive() : true);

        service = serviceRepository.save(service);

        // Update variants in-place by name to preserve variant IDs and Hibernate's managed collection
        if (request.getVariants() != null) {
            List<ServiceVariant> existingVariants = variantRepository.findByServiceId(id);
            Map<String, ServiceVariant> existingByName = existingVariants.stream()
                    .collect(Collectors.toMap(v -> v.getName().toUpperCase(), v -> v, (a, b) -> a));

            Set<String> keptIds = new HashSet<>();

            for (ServiceVariantRequest vr : request.getVariants()) {
                String key = vr.getName() != null ? vr.getName().toUpperCase() : "";
                ServiceVariant existing = existingByName.get(key);
                if (existing != null) {
                    existing.setPrice(vr.getPrice());
                    ServiceVariant saved = variantRepository.save(existing);
                    keptIds.add(saved.getId());
                    if (service.getVariants().stream().noneMatch(v -> saved.getId().equals(v.getId()))) {
                        service.getVariants().add(saved);
                    }
                } else {
                    ServiceVariant created = ServiceVariant.builder()
                            .serviceId(service.getId())
                            .name(vr.getName())
                            .price(vr.getPrice())
                            .build();
                    ServiceVariant saved = variantRepository.save(created);
                    keptIds.add(saved.getId());
                    service.getVariants().add(saved);
                }
            }

            for (ServiceVariant oldVariant : existingVariants) {
                if (!keptIds.contains(oldVariant.getId()) && !variantHasActiveBookings(oldVariant.getId())) {
                    service.getVariants().removeIf(v -> oldVariant.getId().equals(v.getId()));
                    variantRepository.delete(oldVariant);
                }
            }
            variantRepository.flush();
        }

        return mapToServiceDto(service);
    }

    @Transactional
    public void deleteService(String id) {
        com.prettynails.entity.Service service = serviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", id));
        variantRepository.deleteByServiceId(id);
        serviceRepository.delete(service);
    }

    public ServiceDto getServiceById(String id) {
        com.prettynails.entity.Service service = serviceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", id));
        return mapToServiceDto(service);
    }

    public List<ServiceVariantDto> getServiceVariants(String serviceId) {
        return variantRepository.findByServiceId(serviceId).stream()
                .map(v -> ServiceVariantDto.builder()
                        .id(v.getId())
                        .serviceId(v.getServiceId())
                        .name(v.getName())
                        .price(v.getPrice())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * Get pricing rules for a service
     */
    public PricingRulesDto getPricingRules(String serviceId) {
        String key = PRICING_RULES_KEY_PREFIX + serviceId;
        Optional<Setting> setting = settingRepository.findByKey(key);
        if (setting.isPresent()) {
            try {
                return objectMapper.readValue(setting.get().getValue(), PricingRulesDto.class);
            } catch (Exception e) {
                // Return empty rules if parsing fails
            }
        }
        return PricingRulesDto.builder().rules(new ArrayList<>()).build();
    }

    /**
     * Update pricing rules for a service
     */
    @Transactional
    public PricingRulesDto updatePricingRules(String serviceId, PricingRulesRequest request) {
        // Verify service exists
        serviceRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", serviceId));

        String key = PRICING_RULES_KEY_PREFIX + serviceId;
        PricingRulesDto rulesDto = PricingRulesDto.builder()
                .rules(request.getRules() != null ? request.getRules() : new ArrayList<>())
                .build();

        String json;
        try {
            json = objectMapper.writeValueAsString(rulesDto);
        } catch (Exception e) {
            throw new BadRequestException("Failed to serialize pricing rules");
        }

        Setting setting = settingRepository.findByKey(key)
                .orElse(Setting.builder().key(key).description("Pricing rules for service " + serviceId).build());
        setting.setValue(json);
        settingRepository.save(setting);

        return rulesDto;
    }

    /**
     * Calculate variant price with shape surcharge
     */
    public VariantPriceResponse calculateVariantPrice(String serviceId, String variantId, String shape) {
        com.prettynails.entity.Service service = serviceRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", serviceId));

        ServiceVariant variant = variantRepository.findById(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("ServiceVariant", "id", variantId));

        Integer basePrice = variant.getPrice();
        Integer totalSurcharge = 0;
        List<PriceBreakdownDto> breakdown = new ArrayList<>();

        if (shape != null && !shape.isBlank()) {
            PricingRulesDto rules = getPricingRules(serviceId);
            if (rules.getRules() != null) {
                for (PricingRuleDto rule : rules.getRules()) {
                    if (Boolean.TRUE.equals(rule.getIsActive())
                            && shape.equalsIgnoreCase(rule.getShape())
                            && (rule.getVariantName() == null || rule.getVariantName().isBlank()
                                    || rule.getVariantName().equalsIgnoreCase(variant.getName()))) {
                        int surcharge = (basePrice * rule.getSurchargePercent()) / 100;
                        totalSurcharge += surcharge;
                        breakdown.add(PriceBreakdownDto.builder()
                                .rule(rule.getShape() + "_surcharge")
                                .percent(rule.getSurchargePercent())
                                .amount(surcharge)
                                .build());
                    }
                }
            }
        }

        return VariantPriceResponse.builder()
                .basePrice(basePrice)
                .surcharge(totalSurcharge)
                .total(basePrice + totalSurcharge)
                .breakdown(breakdown)
                .build();
    }

    /**
     * Check if a variant has active bookings
     */
    public boolean variantHasActiveBookings(String variantId) {
        return bookingRepository.existsByServiceVariantIdAndStatusIn(
                variantId,
                List.of("PENDING", "CONFIRMED", "IN_PROGRESS")
        );
    }

    /**
     * Delete a variant with protection against active bookings
     */
    @Transactional
    public void deleteVariant(String serviceId, String variantId) {
        // Verify service exists
        serviceRepository.findById(serviceId)
                .orElseThrow(() -> new ResourceNotFoundException("Service", "id", serviceId));

        ServiceVariant variant = variantRepository.findById(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("ServiceVariant", "id", variantId));

        // Check for active bookings
        if (variantHasActiveBookings(variantId)) {
            long activeCount = bookingRepository.countByServiceVariantIdAndStatusIn(
                    variantId,
                    List.of("PENDING", "CONFIRMED", "IN_PROGRESS")
            );
            throw new ConflictException(
                    "Cannot delete variant: " + activeCount + " active booking(s) use this variant. " +
                    "Reassign or cancel bookings first."
            );
        }

        variantRepository.delete(variant);
    }

    private ServiceDto mapToServiceDto(com.prettynails.entity.Service entity) {
        List<ServiceVariantDto> variantDtos = entity.getVariants().stream()
                .map(v -> ServiceVariantDto.builder()
                        .id(v.getId())
                        .serviceId(v.getServiceId())
                        .name(v.getName())
                        .price(v.getPrice())
                        .build())
                .collect(Collectors.toList());

        // Load pricing rules for this service
        PricingRulesDto pricingRules = getPricingRules(entity.getId());

        return ServiceDto.builder()
                .id(entity.getId())
                .name(entity.getName())
                .category(entity.getCategory())
                .description(entity.getDescription())
                .basePrice(entity.getBasePrice())
                .duration(entity.getDuration())
                .isActive(entity.getIsActive())
                .variants(variantDtos)
                .pricingRules(pricingRules)
                .build();
    }
}