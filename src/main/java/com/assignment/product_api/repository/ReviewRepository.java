package com.assignment.product_api.repository;

import com.assignment.product_api.dto.ReviewSummary;
import com.assignment.product_api.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    List<Review> findByProductIdOrderByCreatedAtDescIdDesc(Long productId);

    Optional<Review> findByProductIdAndUsername(Long productId, String username);

    @Query("select new com.assignment.product_api.dto.ReviewSummary(r.productId, avg(r.rating), count(r)) "
            + "from Review r group by r.productId")
    List<ReviewSummary> summaries();
}
