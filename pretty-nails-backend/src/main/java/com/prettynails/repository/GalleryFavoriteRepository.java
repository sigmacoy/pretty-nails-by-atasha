package com.prettynails.repository;

import com.prettynails.entity.GalleryFavorite;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GalleryFavoriteRepository extends JpaRepository<GalleryFavorite, String> {

    Optional<GalleryFavorite> findByUserIdAndGalleryId(String userId, String galleryId);

    List<GalleryFavorite> findByUserId(String userId);

    boolean existsByUserIdAndGalleryId(String userId, String galleryId);

    void deleteByUserIdAndGalleryId(String userId, String galleryId);
}