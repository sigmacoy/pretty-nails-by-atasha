-- V4: Add style, color, shape, and view_count columns to gallery table
-- These columns are required by the Gallery entity but were missing from V1

ALTER TABLE gallery
    ADD COLUMN IF NOT EXISTS style VARCHAR(30),
    ADD COLUMN IF NOT EXISTS color VARCHAR(30),
    ADD COLUMN IF NOT EXISTS shape VARCHAR(30),
    ADD COLUMN IF NOT EXISTS view_count BIGINT NOT NULL DEFAULT 0;

-- Add index for style, color, shape filtering (matching Gallery.java @Index)
CREATE INDEX IF NOT EXISTS idx_gallery_style_color_shape ON gallery(style, color, shape);