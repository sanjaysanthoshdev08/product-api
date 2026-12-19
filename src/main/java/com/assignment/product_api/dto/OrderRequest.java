package com.assignment.product_api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record OrderRequest(
        @NotEmpty(message = "Your bag is empty")
        @Size(max = 50, message = "Too many items in one order")
        List<@Valid Line> items,

        @NotBlank(message = "Full name is required")
        @Size(max = 100, message = "Full name is too long")
        String fullName,

        @NotBlank(message = "Phone is required")
        @Size(max = 30, message = "Phone is too long")
        String phone,

        @NotBlank(message = "Address is required")
        @Size(max = 300, message = "Address is too long")
        String address,

        @NotBlank(message = "City is required")
        @Size(max = 100, message = "City is too long")
        String city,

        @NotBlank(message = "Postcode is required")
        @Size(max = 20, message = "Postcode is too long")
        String postcode) {

    public record Line(
            @NotNull(message = "Product is required") Long productId,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 20, message = "Quantity is too large") Integer quantity,
            @Size(max = 20, message = "Size is too long") String size,
            @Size(max = 40, message = "Color is too long") String color) {
    }
}
