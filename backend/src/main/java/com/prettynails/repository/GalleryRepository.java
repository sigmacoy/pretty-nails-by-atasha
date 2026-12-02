package com.prettynails.repository;

import com.prettynails.entity.Gallery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface GalleryRepository extends JpaRepository<Gallery, String> {

    @Query("SELECT g FROM Gallery g WHERE g.isActive = true " +
            "AND (:search IS NULL OR LOWER(g.title) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) OR LOWER(g.description) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))) " +
            "AND (:category IS NULL OR g.category = :category) " +
            "AND (:style IS NULL OR g.style = :style) " +
            "AND (:color IS NULL OR g.color = :color) " +
            "AND (:shape IS NULL OR g.shape = :shape) " +
            "ORDER BY g.createdAt DESC")
    List<Gallery> searchActive(String search, String category, String style, String color, String shape);

    @Query("SELECT g FROM Gallery g WHERE g.isActive = true " +
            "AND (:search IS NULL OR LOWER(g.title) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')) OR LOWER(g.description) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))) " +
            "AND (:category IS NULL OR g.category = :category) " +
            "AND (:style IS NULL OR g.style = :style) " +
            "AND (:color IS NULL OR g.color = :color) " +
            "AND (:shape IS NULL OR g.shape = :shape) " +
            "ORDER BY g.createdAt DESC")
    Page<Gallery> searchActive(String search, String category, String style, String color, String shape, Pageable pageable);

    @Modifying
    @Transactional
    @Query("UPDATE Gallery g SET g.viewCount = g.viewCount + 1 WHERE g.id = :id")
    void incrementViewCount(String id);

    List<Gallery> findAllByOrderByViewCountDesc();
}