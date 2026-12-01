package com.prettynails.service;

import com.prettynails.dto.UploadDtos.UploadResponse;
import com.prettynails.exception.BadRequestException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes
    private static final int MAX_DIMENSION = 4000; // max width/height in pixels
    private static final List<String> ALLOWED_CONTENT_TYPES = Arrays.asList(
            "image/jpeg",
            "image/png",
            "image/webp"
    );
    private static final List<String> ALLOWED_EXTENSIONS = Arrays.asList(
            "jpg",
            "jpeg",
            "png",
            "webp"
    );

    private final Path rootLocation;
    private final String baseUrl;

    public FileStorageService(
            @Value("${app.upload.dir:uploads}") String uploadDir,
            @Value("${app.upload.base-url:}") String baseUrl
    ) {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.baseUrl = baseUrl;
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(rootLocation);
            log.info("Upload directory initialized at: {}", rootLocation);
        } catch (IOException e) {
            log.error("Could not initialize upload storage location", e);
            throw new RuntimeException("Could not initialize upload storage location", e);
        }
    }

    public UploadResponse storeFile(MultipartFile file) {
        validateFile(file);

        String originalFilename = StringUtils.cleanPath(
                file.getOriginalFilename() != null ? file.getOriginalFilename() : "upload"
        );
        String extension = getExtension(originalFilename);

        // Determine output extension (WebP gets converted to PNG since JDK doesn't support WebP encoding)
        String outputExtension = extension.toLowerCase(Locale.ROOT).equals("webp") ? "png" : extension;

        String storedFilename = UUID.randomUUID() + "." + outputExtension;
        Path destinationFile = this.rootLocation.resolve(storedFilename).normalize().toAbsolutePath();

        if (!destinationFile.getParent().equals(this.rootLocation)) {
            throw new BadRequestException("Cannot store file outside target upload directory.");
        }

        try (InputStream inputStream = file.getInputStream()) {
            // Read image and validate dimensions, strip EXIF
            byte[] processedImage = processImage(inputStream, extension);
            Files.write(destinationFile, processedImage);
            log.info("File successfully stored: {} (original: {}, size: {} bytes)",
                    storedFilename, originalFilename, processedImage.length);
        } catch (IOException e) {
            log.error("Failed to store file: {}", originalFilename, e);
            throw new BadRequestException("Failed to store file: " + e.getMessage());
        }

        String fileUrl = buildFileUrl(storedFilename);

        return UploadResponse.builder()
                .url(fileUrl)
                .filename(storedFilename)
                .size(file.getSize())
                .build();
    }

    /**
     * Process the image: validate dimensions and strip EXIF metadata by re-encoding.
     * @param inputStream the input stream of the uploaded image
     * @param extension the file extension (jpg, jpeg, png, webp)
     * @return the processed image bytes
     * @throws IOException if image processing fails
     */
    private byte[] processImage(InputStream inputStream, String extension) throws IOException {
        // Read the image to validate dimensions
        BufferedImage image = ImageIO.read(inputStream);
        if (image == null) {
            throw new BadRequestException("Invalid image file: could not decode image.");
        }

        int width = image.getWidth();
        int height = image.getHeight();

        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            throw new BadRequestException(
                    String.format("Image dimensions (%dx%d) exceed maximum allowed size of %dx%d pixels.",
                            width, height, MAX_DIMENSION, MAX_DIMENSION));
        }

        // Re-encode to strip EXIF metadata
        // Use the same format as the original, but convert WebP to PNG since JDK doesn't support WebP encoding
        String formatName = switch (extension.toLowerCase(Locale.ROOT)) {
            case "jpg", "jpeg" -> "JPEG";
            case "png" -> "PNG";
            case "webp" -> "PNG"; // Convert WebP to PNG (JDK doesn't support WebP encoding)
            default -> "PNG";
        };

        // Determine output extension (WebP gets converted to PNG)
        String outputExtension = formatName.equals("PNG") ? "png" : extension.toLowerCase(Locale.ROOT);

        try (ByteArrayOutputStream outputStream = new ByteArrayOutputStream()) {
            // For JPEG, we can optionally set quality; for PNG, default is fine
            ImageIO.write(image, formatName, outputStream);
            return outputStream.toByteArray();
        }
    }

    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded file cannot be empty.");
        }

        if (file.getSize() > MAX_FILE_SIZE) {
            throw new BadRequestException("File size (" + (file.getSize() / 1024 / 1024) + "MB) exceeds maximum allowed size of 5MB.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new BadRequestException("Invalid file type [" + contentType + "]. Only JPEG, PNG, and WebP images are allowed.");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.trim().isEmpty()) {
            throw new BadRequestException("File name cannot be empty.");
        }

        String extension = getExtension(originalFilename);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new BadRequestException("Invalid file extension [." + extension + "]. Only .jpg, .jpeg, .png, and .webp are allowed.");
        }
    }

    private String getExtension(String filename) {
        int dotIndex = filename.lastIndexOf('.');
        if (dotIndex == -1 || dotIndex == filename.length() - 1) {
            return "";
        }
        return filename.substring(dotIndex + 1).toLowerCase(Locale.ROOT);
    }

    private String buildFileUrl(String filename) {
        if (baseUrl != null && !baseUrl.trim().isEmpty()) {
            String cleanBase = baseUrl.trim().replaceAll("/+$", "");
            return cleanBase + "/uploads/" + filename;
        }

        try {
            return ServletUriComponentsBuilder.fromCurrentContextPath()
                    .path("/uploads/")
                    .path(filename)
                    .toUriString();
        } catch (Exception e) {
            return "/uploads/" + filename;
        }
    }

    public Path getRootLocation() {
        return rootLocation;
    }
}
