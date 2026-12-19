package com.assignment.product_api.service;

import com.assignment.product_api.entity.ProductImage;
import com.assignment.product_api.exception.TryOnException;
import com.assignment.product_api.repository.ProductImageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/** Saves and reads product photos uploaded by an admin. */
@Service
public class ProductImageService {

    private static final long MAX_BYTES = 5L * 1024 * 1024;

    private final ProductImageRepository repository;

    public ProductImageService(ProductImageRepository repository) {
        this.repository = repository;
    }

    public ProductImage save(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new TryOnException(HttpStatus.BAD_REQUEST, "Choose a photo to upload.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new TryOnException(HttpStatus.BAD_REQUEST, "The photo is larger than 5 MB.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new TryOnException(HttpStatus.BAD_REQUEST, "The photo could not be read.");
        }
        String mime = sniffMime(bytes);
        if (mime == null) {
            throw new TryOnException(HttpStatus.BAD_REQUEST,
                    "Only JPG, PNG or WebP photos are allowed.");
        }
        return repository.save(new ProductImage(mime, bytes));
    }

    public ProductImage get(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new TryOnException(HttpStatus.NOT_FOUND, "Photo not found."));
    }

    // The type comes from the file's first bytes, not from its name
    private static String sniffMime(byte[] b) {
        if (b.length > 12) {
            if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return "image/jpeg";
            if ((b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
            if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                    && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        }
        return null;
    }
}
