package com.assignment.product_api.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReviewRequest(
        @NotNull(message = "Product is required") Long productId,
        @NotNull(message = "Rating is required")
        @Min(value = 1, message = "Rating must be 1 to 5")
        @Max(value = 5, message = "Rating must be 1 to 5") Integer rating,
        @Size(max = 1000, message = "Comment is too long (1000 characters at most)") String comment) {
}
