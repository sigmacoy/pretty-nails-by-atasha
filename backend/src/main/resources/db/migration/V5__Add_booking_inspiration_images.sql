-- V5: Add inspiration_images column to bookings table for up to 5 inspiration image URLs
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS inspiration_images TEXT;
