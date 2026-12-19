package com.assignment.product_api.service;

import com.assignment.product_api.dto.OrderRequest;
import com.assignment.product_api.dto.OrderResponse;
import com.assignment.product_api.entity.CustomerOrder;
import com.assignment.product_api.entity.OrderItem;
import com.assignment.product_api.entity.Product;
import com.assignment.product_api.exception.OrderException;
import com.assignment.product_api.repository.CustomerOrderRepository;
import com.assignment.product_api.repository.ProductRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class OrderService {

    private static final Set<String> STATUSES = Set.of("PLACED", "SHIPPED", "DELIVERED", "CANCELLED");

    private final CustomerOrderRepository orderRepository;
    private final ProductRepository productRepository;

    public OrderService(CustomerOrderRepository orderRepository,
                        ProductRepository productRepository) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
    }

    /**
     * Prices come from the database, never from the browser. Stock is checked
     * and lowered in the same transaction; if any item is short, nothing is saved.
     */
    @Transactional
    public OrderResponse place(String username, OrderRequest request) {
        CustomerOrder order = new CustomerOrder(username, request.fullName().trim(),
                request.phone().trim(), request.address().trim(),
                request.city().trim(), request.postcode().trim());

        // How many of each product the whole order wants (a product may be on several lines)
        Map<Long, Integer> wanted = new LinkedHashMap<>();
        for (OrderRequest.Line line : request.items()) {
            wanted.merge(line.productId(), line.quantity(), Integer::sum);
        }
        // Lock in a fixed order so two orders cannot wait on each other
        List<Long> ids = new ArrayList<>(wanted.keySet());
        ids.sort(Comparator.naturalOrder());
        Map<Long, Product> products = new LinkedHashMap<>();
        for (Long id : ids) {
            Product p = productRepository.findByIdForUpdate(id).orElseThrow(() ->
                    new OrderException(HttpStatus.NOT_FOUND,
                            "A product in your bag is no longer sold."));
            int qty = wanted.get(id);
            if (p.getQuantity() == null || p.getQuantity() < qty) {
                int left = p.getQuantity() == null ? 0 : Math.max(0, p.getQuantity());
                throw new OrderException(HttpStatus.CONFLICT, left == 0
                        ? p.getName() + " is sold out."
                        : "Only " + left + " of " + p.getName() + " left.");
            }
            p.setQuantity(p.getQuantity() - qty);
            products.put(id, p);
        }

        for (OrderRequest.Line line : request.items()) {
            Product p = products.get(line.productId());
            String photo = p.getImageUrl() == null ? null : p.getImageUrl().split(",")[0].trim();
            order.addItem(new OrderItem(p.getId(), p.getName(), photo,
                    blankToNull(line.size()), blankToNull(line.color()),
                    p.getPrice(), line.quantity()));
        }
        productRepository.saveAll(products.values());
        return toResponse(orderRepository.save(order));
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> mine(String username) {
        return orderRepository.findByUsernameOrderByCreatedAtDescIdDesc(username)
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> all() {
        return orderRepository.findAllByOrderByCreatedAtDescIdDesc()
                .stream().map(this::toResponse).toList();
    }

    /** Admin: move an order along. Cancelling puts its items back in stock; a cancelled order is final. */
    @Transactional
    public OrderResponse changeStatus(Long id, String status) {
        if (status == null || !STATUSES.contains(status)) {
            throw new OrderException(HttpStatus.BAD_REQUEST,
                    "Status must be PLACED, SHIPPED, DELIVERED or CANCELLED.");
        }
        CustomerOrder order = orderRepository.findById(id).orElseThrow(() ->
                new OrderException(HttpStatus.NOT_FOUND, "Order not found."));
        if (order.getStatus().equals(status)) {
            return toResponse(order);
        }
        if (order.getStatus().equals("CANCELLED")) {
            throw new OrderException(HttpStatus.CONFLICT, "A cancelled order cannot be changed.");
        }
        if (status.equals("CANCELLED")) {
            List<OrderItem> items = new ArrayList<>(order.getItems());
            items.sort(Comparator.comparing(OrderItem::getProductId));
            for (OrderItem item : items) {
                // a product deleted since the order has nothing to restock
                productRepository.findByIdForUpdate(item.getProductId()).ifPresent(p ->
                        p.setQuantity((p.getQuantity() == null ? 0 : p.getQuantity()) + item.getQuantity()));
            }
        }
        order.setStatus(status);
        return toResponse(orderRepository.save(order));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private OrderResponse toResponse(CustomerOrder o) {
        List<OrderResponse.Line> lines = o.getItems().stream()
                .map(i -> new OrderResponse.Line(i.getProductId(), i.getProductName(),
                        i.getImageUrl(), i.getSize(), i.getColor(),
                        i.getUnitPrice(), i.getQuantity()))
                .toList();
        return new OrderResponse(o.getId(), o.getUsername(), o.getStatus(), o.getTotal(),
                o.getFullName(), o.getPhone(), o.getAddress(), o.getCity(), o.getPostcode(),
                o.getCreatedAt(), lines);
    }
}
