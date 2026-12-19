package com.assignment.product_api.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Long id,
        String username,
        String status,
        BigDecimal total,
        String fullName,
        String phone,
        String address,
        String city,
        String postcode,
        LocalDateTime createdAt,
        List<Line> items) {

    public record Line(
            Long productId,
            String productName,
            String imageUrl,
            String size,
            String color,
            BigDecimal unitPrice,
            Integer quantity) {
    }
}
