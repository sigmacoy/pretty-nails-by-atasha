-- V6: Allow storing full payment proof URLs or base64 data URIs
ALTER TABLE payments ALTER COLUMN proof_image_url TYPE TEXT;
