package com.assignment.product_api.controller;

import com.assignment.product_api.entity.ProductImage;
import com.assignment.product_api.service.ProductImageService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Map;

/**
 * Product photos. Uploading is ADMIN only; viewing is public (an image tag
 * cannot send a login token), see SecurityConfig.
 */
@RestController
@RequestMapping("/api/v1/product-images")
public class ProductImageController {

    private final ProductImageService service;

    public ProductImageController(ProductImageService service) {
        this.service = service;
    }

    // Returns {"url": "/api/v1/product-images/12"} to store in a product's imageUrl
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> upload(@RequestParam("file") MultipartFile file) {
        ProductImage saved = service.save(file);
        return Map.of("url", "/api/v1/product-images/" + saved.getId());
    }

    @GetMapping("/{id}")
    public ResponseEntity<byte[]> view(@PathVariable Long id) {
        ProductImage image = service.get(id);
        // a photo never changes once saved, so browsers may keep it
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic())
                .contentType(MediaType.parseMediaType(image.getMimeType()))
                .body(image.getImage());
    }
}
