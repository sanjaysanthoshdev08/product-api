package com.assignment.product_api.service;

import com.assignment.product_api.dto.ReviewRequest;
import com.assignment.product_api.dto.ReviewResponse;
import com.assignment.product_api.dto.ReviewSummary;
import com.assignment.product_api.entity.Review;
import com.assignment.product_api.exception.ReviewException;
import com.assignment.product_api.repository.CustomerOrderRepository;
import com.assignment.product_api.repository.ProductRepository;
import com.assignment.product_api.repository.ReviewRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final CustomerOrderRepository orderRepository;

    public ReviewService(ReviewRepository reviewRepository,
                         ProductRepository productRepository,
                         CustomerOrderRepository orderRepository) {
        this.reviewRepository = reviewRepository;
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> forProduct(Long productId) {
        return reviewRepository.findByProductIdOrderByCreatedAtDescIdDesc(productId)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewSummary> summaries() {
        return reviewRepository.summaries();
    }

    /** A second review of the same product by the same user replaces the first. */
    @Transactional
    public ReviewResponse save(String username, ReviewRequest request) {
        if (!productRepository.existsById(request.productId())) {
            throw new ReviewException(HttpStatus.NOT_FOUND, "Product not found.");
        }
        String comment = request.comment() == null || request.comment().isBlank()
                ? null : request.comment().trim();
        Review review = reviewRepository
                .findByProductIdAndUsername(request.productId(), username).orElse(null);
        if (review == null) {
            review = new Review(request.productId(), username, request.rating(), comment);
        } else {
            review.update(request.rating(), comment);
        }
        return toResponse(reviewRepository.save(review));
    }

    /** The writer can delete their own review; an admin can delete any. */
    @Transactional
    public void delete(Long id, String username, boolean admin) {
        Review review = reviewRepository.findById(id).orElseThrow(() ->
                new ReviewException(HttpStatus.NOT_FOUND, "Review not found."));
        if (!admin && !review.getUsername().equals(username)) {
            throw new ReviewException(HttpStatus.FORBIDDEN, "You can only delete your own review.");
        }
        reviewRepository.delete(review);
    }

    private ReviewResponse toResponse(Review r) {
        boolean verified = orderRepository.existsByUsernameAndStatusNotAndItems_ProductId(
                r.getUsername(), "CANCELLED", r.getProductId());
        return new ReviewResponse(r.getId(), r.getProductId(), r.getUsername(),
                r.getRating(), r.getComment(), r.getCreatedAt(), verified);
    }
}
