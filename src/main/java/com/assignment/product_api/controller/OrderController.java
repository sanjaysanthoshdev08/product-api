package com.assignment.product_api.controller;

import com.assignment.product_api.dto.OrderRequest;
import com.assignment.product_api.dto.OrderResponse;
import com.assignment.product_api.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Placing and reading orders. "all" is ADMIN only (see SecurityConfig). */
@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse place(Authentication auth, @Valid @RequestBody OrderRequest request) {
        return orderService.place(auth.getName(), request);
    }

    @GetMapping
    public List<OrderResponse> mine(Authentication auth) {
        return orderService.mine(auth.getName());
    }

    // ADMIN only: body {"status": "SHIPPED"}
    @PatchMapping("/{id}/status")
    public OrderResponse changeStatus(@PathVariable Long id,
                                      @RequestBody java.util.Map<String, String> body) {
        return orderService.changeStatus(id, body.get("status"));
    }

    @GetMapping("/all")
    public List<OrderResponse> all() {
        return orderService.all();
    }
}
