package com.assignment.product_api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** A product photo an admin uploaded. Products point to it by URL (/api/v1/product-images/{id}). */
@Entity
@Table(name = "product_image")
public class ProductImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String mimeType;

    @Lob
    @Column(nullable = false, columnDefinition = "LONGBLOB")
    private byte[] image;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public ProductImage() {
    }

    public ProductImage(String mimeType, byte[] image) {
        this.mimeType = mimeType;
        this.image = image;
    }

    public Long getId() { return id; }
    public String getMimeType() { return mimeType; }
    public byte[] getImage() { return image; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
