package com.assignment.product_api.controller;

import com.assignment.product_api.dto.ReviewRequest;
import com.assignment.product_api.dto.ReviewResponse;
import com.assignment.product_api.dto.ReviewSummary;
import com.assignment.product_api.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Product reviews. Any signed-in user can read and write; deleting is the writer or an ADMIN. */
@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public List<ReviewResponse> forProduct(@RequestParam("productId") Long productId) {
        return reviewService.forProduct(productId);
    }

    // Average rating and count for every reviewed product (for the shop cards)
    @GetMapping("/summary")
    public List<ReviewSummary> summary() {
        return reviewService.summaries();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse save(Authentication auth, @Valid @RequestBody ReviewRequest request) {
        return reviewService.save(auth.getName(), request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(Authentication auth, @PathVariable Long id) {
        boolean admin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        reviewService.delete(id, auth.getName(), admin);
        return ResponseEntity.noContent().build();
    }
}
