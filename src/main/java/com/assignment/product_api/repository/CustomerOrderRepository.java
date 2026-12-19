package com.assignment.product_api.repository;

import com.assignment.product_api.entity.CustomerOrder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CustomerOrderRepository extends JpaRepository<CustomerOrder, Long> {

    List<CustomerOrder> findByUsernameOrderByCreatedAtDescIdDesc(String username);

    List<CustomerOrder> findAllByOrderByCreatedAtDescIdDesc();

    // Has this user ordered this product (and not cancelled it)? Used for the verified-buyer mark
    boolean existsByUsernameAndStatusNotAndItems_ProductId(String username, String status, Long productId);
}
