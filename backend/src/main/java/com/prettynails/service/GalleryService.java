package com.prettynails.service;

import com.prettynails.dto.GalleryDtos.*;
import com.prettynails.entity.Gallery;
import com.prettynails.entity.GalleryFavorite;
import com.prettynails.entity.User;
import com.prettynails.exception.ResourceNotFoundException;
import com.prettynails.repository.GalleryFavoriteRepository;
import com.prettynails.repository.GalleryRepository;
import com.prettynails.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class GalleryService {

    private final GalleryRepository galleryRepository;
    private final GalleryFavoriteRepository galleryFavoriteRepository;
    private final UserRepository userRepository;

    public List<GalleryDto> getPublicGallery(String search, String category, String style, String color, String shape) {
        return galleryRepository.searchActive(search, category, style, color, shape).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public List<GalleryDto> getPublicGallery(String search, String category) {
        return getPublicGallery(search, category, null, null, null);
    }

    public List<GalleryDto> getAdminGallery(String search, String category, String style, String color, String shape) {
        return galleryRepository.searchActive(search, category, style, color, shape).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public List<GalleryDto> getAdminGallery(String search, String category) {
        return getAdminGallery(search, category, null, null, null);
    }

    public Page<GalleryDto> getAdminGallery(String search, String category, String style, String color, String shape, Pageable pageable) {
        Page<Gallery> page = galleryRepository.searchActive(search, category, style, color, shape, pageable);
        return page.map(this::mapToDto);
    }

    public Page<GalleryDto> getAdminGallery(String search, String category, Pageable pageable) {
        return getAdminGallery(search, category, null, null, null, pageable);
    }

    public GalleryDto getGalleryById(String id) {
        Gallery gallery = galleryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Gallery", "id", id));
        return mapToDto(gallery);
    }

    @Transactional
    public void incrementViewCount(String id) {
        galleryRepository.incrementViewCount(id);
    }

    @Transactional
    public GalleryDto createGallery(GalleryRequest request) {
        Gallery gallery = Gallery.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .category(request.getCategory())
                .style(request.getStyle())
                .color(request.getColor())
                .shape(request.getShape())
                .isActive(request.getIsActive() != null ? request.getIsActive() : true)
                .build();

        gallery = galleryRepository.saveAndFlush(gallery);
        return mapToDto(gallery);
    }

    @Transactional
    public GalleryDto updateGallery(String id, GalleryRequest request) {
        Gallery gallery = galleryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Gallery", "id", id));

        gallery.setTitle(request.getTitle());
        gallery.setDescription(request.getDescription());
        gallery.setImageUrl(request.getImageUrl());
        gallery.setCategory(request.getCategory());
        gallery.setStyle(request.getStyle());
        gallery.setColor(request.getColor());
        gallery.setShape(request.getShape());
        gallery.setIsActive(request.getIsActive() != null ? request.getIsActive() : true);

        gallery = galleryRepository.saveAndFlush(gallery);
        return mapToDto(gallery);
    }

    @Transactional
    public void deleteGallery(String id) {
        Gallery gallery = galleryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Gallery", "id", id));
        galleryRepository.delete(gallery);
    }

    @Transactional
    public FavoriteResponse toggleFavorite(String galleryId) {
        User user = getCurrentUser();
        String userId = user.getId();

        Gallery gallery = galleryRepository.findById(galleryId)
                .orElseThrow(() -> new ResourceNotFoundException("Gallery", "id", galleryId));

        boolean isFavorited = galleryFavoriteRepository.existsByUserIdAndGalleryId(userId, galleryId);

        if (isFavorited) {
            galleryFavoriteRepository.deleteByUserIdAndGalleryId(userId, galleryId);
            return FavoriteResponse.builder()
                    .galleryId(galleryId)
                    .isFavorited(false)
                    .message("Removed from favorites")
                    .build();
        } else {
            GalleryFavorite favorite = GalleryFavorite.builder()
                    .user(user)
                    .gallery(gallery)
                    .build();
            galleryFavoriteRepository.save(favorite);
            return FavoriteResponse.builder()
                    .galleryId(galleryId)
                    .isFavorited(true)
                    .message("Added to favorites")
                    .build();
        }
    }

    public List<String> getUserFavoriteGalleryIds() {
        User user = getCurrentUser();
        String userId = user.getId();
        return galleryFavoriteRepository.findByUserId(userId).stream()
                .map(f -> f.getGallery().getId())
                .collect(Collectors.toList());
    }

    private User getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth.getPrincipal().equals("anonymousUser")) {
            throw new IllegalStateException("User not authenticated");
        }
        String email = auth.getName();
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
    }

    private GalleryDto mapToDto(Gallery g) {
        return GalleryDto.builder()
                .id(g.getId())
                .title(g.getTitle())
                .description(g.getDescription())
                .imageUrl(g.getImageUrl())
                .category(g.getCategory())
                .style(g.getStyle())
                .color(g.getColor())
                .shape(g.getShape())
                .isActive(g.getIsActive())
                .viewCount(g.getViewCount())
                .createdAt(g.getCreatedAt() != null ? g.getCreatedAt().toString() : null)
                .updatedAt(g.getUpdatedAt() != null ? g.getUpdatedAt().toString() : null)
                .build();
    }
}