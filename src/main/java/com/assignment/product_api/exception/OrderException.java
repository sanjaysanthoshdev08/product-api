package com.assignment.product_api.exception;

import org.springframework.http.HttpStatus;

/** An order that cannot be placed (for example not enough stock). */
public class OrderException extends RuntimeException {

    private final HttpStatus status;

    public OrderException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
