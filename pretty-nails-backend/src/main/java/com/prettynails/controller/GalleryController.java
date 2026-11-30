package com.prettynails.controller;

import com.prettynails.dto.GalleryDtos.*;
import com.prettynails.service.GalleryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class GalleryController {

    private final GalleryService galleryService;

    @GetMapping("/gallery")
    public ResponseEntity<List<GalleryDto>> getPublicGallery(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String style,
            @RequestParam(required = false) String color,
            @RequestParam(required = false) String shape
    ) {
        List<GalleryDto> gallery = galleryService.getPublicGallery(search, category, style, color, shape);
        return ResponseEntity.ok(gallery);
    }

    @GetMapping("/gallery/{id}")
    public ResponseEntity<GalleryDto> getPublicGalleryById(@PathVariable String id) {
        return ResponseEntity.ok(galleryService.getGalleryById(id));
    }

    @PostMapping("/gallery/{id}/favorite")
    public ResponseEntity<FavoriteResponse> toggleFavorite(@PathVariable String id) {
        FavoriteResponse response = galleryService.toggleFavorite(id);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/gallery/{id}/view")
    public ResponseEntity<Void> incrementViewCount(@PathVariable String id) {
        galleryService.incrementViewCount(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/gallery/favorites")
    public ResponseEntity<List<String>> getUserFavorites() {
        List<String> favoriteIds = galleryService.getUserFavoriteGalleryIds();
        return ResponseEntity.ok(favoriteIds);
    }

    @GetMapping("/admin/gallery")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<AdminGalleryPageResponse> getAdminGallery(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String style,
            @RequestParam(required = false) String color,
            @RequestParam(required = false) String shape,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        Page<GalleryDto> page = galleryService.getAdminGallery(search, category, style, color, shape, pageable);
        AdminGalleryPageResponse response = AdminGalleryPageResponse.builder()
                .content(page.getContent())
                .number(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .first(page.isFirst())
                .last(page.isLast())
                .build();
        return ResponseEntity.ok(response);
    }

    @GetMapping("/admin/gallery/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GalleryDto> getAdminGalleryById(@PathVariable String id) {
        return ResponseEntity.ok(galleryService.getGalleryById(id));
    }

    @PostMapping("/admin/gallery")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GalleryDto> createGallery(@Valid @RequestBody GalleryRequest request) {
        GalleryDto created = galleryService.createGallery(request);
        return ResponseEntity.ok(created);
    }

    @PutMapping("/admin/gallery/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GalleryDto> updateGallery(
            @PathVariable String id,
            @Valid @RequestBody GalleryRequest request
    ) {
        GalleryDto updated = galleryService.updateGallery(id, request);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/admin/gallery/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteGallery(@PathVariable String id) {
        galleryService.deleteGallery(id);
        return ResponseEntity.noContent().build();
    }
}