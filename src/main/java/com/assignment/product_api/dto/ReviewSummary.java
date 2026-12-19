package com.assignment.product_api.dto;

/** Average rating and number of reviews of one product. */
public record ReviewSummary(Long productId, Double average, Long count) {
}
