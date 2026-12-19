package com.assignment.product_api.exception;

import org.springframework.http.HttpStatus;

/** A review that cannot be saved or deleted, with the HTTP status to answer with. */
public class ReviewException extends RuntimeException {

    private final HttpStatus status;

    public ReviewException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
