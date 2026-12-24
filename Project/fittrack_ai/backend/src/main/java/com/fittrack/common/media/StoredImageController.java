package com.fittrack.common.media;

import com.fittrack.lunch.entity.LunchPaymentSettings;
import com.fittrack.lunch.repository.LunchPaymentSettingsRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.time.Duration;
import java.util.Base64;
import java.util.Optional;
import java.util.Set;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
public class StoredImageController {

    private static final Set<String> ALLOWED_MEDIA_TYPES = Set.of(
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/gif",
            "image/avif"
    );

    private final StoredImageRepository storedImages;
    private final LunchPaymentSettingsRepository paymentSettingsRepository;
    private final MediaStorageService mediaStorageService;

    @GetMapping("/lunch-items/{id}")
    public ResponseEntity<byte[]> lunchItem(@PathVariable String id, @RequestParam(required = false) String v) {
        return catalogImage(storedImages.findLunchItemImage(id), v);
    }

    @GetMapping("/foods/{id}")
    public ResponseEntity<byte[]> food(@PathVariable String id, @RequestParam(required = false) String v) {
        return catalogImage(storedImages.findFoodImage(id), v);
    }

    @GetMapping("/exercises/{id}")
    public ResponseEntity<byte[]> exercise(@PathVariable String id, @RequestParam(required = false) String v) {
        return catalogImage(storedImages.findExerciseImage(id), v);
    }

    @GetMapping("/payment-qr")
    public ResponseEntity<byte[]> paymentQr() {
        String storedValue = paymentSettingsRepository
                .findById(LunchPaymentSettings.DEFAULT_ID)
                .map(LunchPaymentSettings::getQrImageUrl)
                .orElse(null);
        if (storedValue != null && storedValue.startsWith("https://")) {
            MediaStorageService.DownloadedImage image = mediaStorageService.downloadProtected(storedValue);
            return ResponseEntity.ok()
                    .header("X-Content-Type-Options", "nosniff")
                    .header("Cache-Control", "private, max-age=300")
                    .contentType(MediaType.parseMediaType(image.mimeType()))
                    .body(image.bytes());
        }
        return imageResponse(storedValue);
    }

    /**
     * Catalog images are public. When the version in the URL is the current one the content can
     * never change, so the CDN in front of the API may keep it and spare the database.
     */
    private ResponseEntity<byte[]> catalogImage(Optional<StoredImageRepository.ImageRow> row, String version) {
        String reference = row.map(StoredImageRepository.ImageRow::getReference).orElse(null);
        String content = row.map(StoredImageRepository.ImageRow::getDataUri).orElse(null);
        ResponseEntity<byte[]> response = imageResponse(content == null ? reference : content);
        if (!ImageReferences.isEmbedded(reference) || !ImageReferences.version(reference).equals(version)) {
            return response;
        }
        return ResponseEntity.status(response.getStatusCode())
                .headers(response.getHeaders())
                .header("CDN-Cache-Control", "public, max-age=31536000")
                .body(response.getBody());
    }

    private ResponseEntity<byte[]> imageResponse(String storedValue) {
        if (storedValue == null || storedValue.isBlank()) {
            throw new ResponseStatusException(NOT_FOUND, "Không tìm thấy ảnh");
        }
        if (storedValue.startsWith("http://") || storedValue.startsWith("https://")) {
            return ResponseEntity.status(302)
                    .location(URI.create(storedValue))
                    .build();
        }

        int metadataEnd = storedValue.indexOf(',');
        int typeEnd = storedValue.indexOf(';');
        if (!storedValue.startsWith("data:")
                || metadataEnd < 0
                || typeEnd < 5
                || typeEnd > metadataEnd
                || !storedValue.substring(typeEnd, metadataEnd).equals(";base64")) {
            throw new ResponseStatusException(NOT_FOUND, "Ảnh không hợp lệ");
        }

        String mediaType = storedValue.substring(5, typeEnd).toLowerCase();
        if (!ALLOWED_MEDIA_TYPES.contains(mediaType)) {
            throw new ResponseStatusException(NOT_FOUND, "Định dạng ảnh không được hỗ trợ");
        }

        try {
            byte[] bytes = Base64.getDecoder().decode(storedValue.substring(metadataEnd + 1));
            return ResponseEntity.ok()
                    .header("X-Content-Type-Options", "nosniff")
                    .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                    .contentType(MediaType.parseMediaType(mediaType))
                    .body(bytes);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(NOT_FOUND, "Ảnh không hợp lệ", exception);
        }
    }
}
