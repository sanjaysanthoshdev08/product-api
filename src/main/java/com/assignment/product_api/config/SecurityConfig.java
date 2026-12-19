package com.assignment.product_api.config;

import com.assignment.product_api.security.CustomUserDetailsService;
import com.assignment.product_api.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    // PASSWORD ENCODER
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // AUTHENTICATION MANAGER
    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration configuration)
            throws Exception {

        return configuration.getAuthenticationManager();
    }

    // SECURITY FILTER CHAIN
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            CustomUserDetailsService customUserDetailsService)
            throws Exception {

        http
                // REST API does not use CSRF
                .csrf(csrf -> csrf.disable())

                // JWT authentication is stateless
                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                // Return 401 when user is not authenticated
                .exceptionHandling(exception ->
                        exception.authenticationEntryPoint(
                                (request, response, authException) ->
                                        response.sendError(
                                                HttpServletResponse.SC_UNAUTHORIZED,
                                                "Unauthorized"
                                        )
                        )
                )

                // Authorization rules
                .authorizeHttpRequests(auth -> auth

                        // Public authentication endpoints
                        .requestMatchers(
                                "/api/v1/auth/register",
                                "/api/v1/auth/login",
                                "/api/v1/auth/forgot-password",
                                "/api/v1/auth/reset-password",
                                // Error dispatch path: without this, real
                                // status codes (400/403/...) become 401
                                "/error"
                        ).permitAll()

                        // Product photos: anyone can view (image tags send no token)
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/v1/product-images/**"
                        ).permitAll()

                        // Product photos: upload -> ADMIN only
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/v1/product-images/**"
                        ).hasRole("ADMIN")

                        // CREATE product -> ADMIN only
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/v1/products/**"
                        ).hasRole("ADMIN")

                        // UPDATE product -> ADMIN only
                        .requestMatchers(
                                HttpMethod.PUT,
                                "/api/v1/products/**"
                        ).hasRole("ADMIN")

                        // DELETE product -> ADMIN only
                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/v1/products/**"
                        ).hasRole("ADMIN")

                        // Ready-made outfit pictures: upload / delete -> ADMIN only
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/v1/looks/**"
                        ).hasRole("ADMIN")

                        .requestMatchers(
                                HttpMethod.DELETE,
                                "/api/v1/looks/**"
                        ).hasRole("ADMIN")

                        // All customers' orders -> ADMIN only (own orders: any signed-in user)
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/v1/orders/all"
                        ).hasRole("ADMIN")

                        // Change an order's status -> ADMIN only
                        .requestMatchers(
                                HttpMethod.PATCH,
                                "/api/v1/orders/**"
                        ).hasRole("ADMIN")

                        // GET products -> USER or ADMIN
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/v1/products/**"
                        ).authenticated()

                        // Everything else requires authentication
                        .anyRequest()
                        .authenticated()
                )

                // Add JWT filter before Spring's username/password filter
                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }
}