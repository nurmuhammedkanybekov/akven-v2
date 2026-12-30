package com.akven.thesis.config;

import com.akven.thesis.user.User;
import com.akven.thesis.user.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Verifies the Authorization: Bearer <token> header.
 *
 * A missing or invalid token is deliberately NOT an error here: it just
 * leaves the SecurityContext empty, so SecurityConfig's per-route rules are
 * what return 401 for an unauthenticated request to a protected endpoint.
 *
 * Rebuilt for this project's JwtService rather than a direct port of the
 * Nevis IAM filter, since Nevis used session-backed auth in places this
 * project deliberately keeps stateless.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final UserRepository users;
    private final SignedOut signedOut;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository users, SignedOut signedOut) {
        this.signedOut = signedOut;
        this.jwtService = jwtService;
        this.users = users;
    }

    /**
     * The token proves who signed in; the account decides what they may do now. So the role comes from the database,
     * and a token is refused once its account is disabled, its password was reset after the token was issued, or its
     * owner signed out. Two indexed lookups per request are the price of being able to end a session.
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (StringUtils.hasText(header) && header.startsWith(BEARER_PREFIX)) {
            try {
                String token = header.substring(BEARER_PREFIX.length());
                Claims claims = jwtService.parseClaims(token);
                users.findByEmail(claims.getSubject())
                        .filter(User::isActive)
                        .filter(u -> issuedAfterLastChange(claims, u))
                        .filter(u -> !signedOut.contains(token))
                        .ifPresentOrElse(user -> SecurityContextHolder.getContext().setAuthentication(
                                new UsernamePasswordAuthenticationToken(user.getEmail(), null,
                                        List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole())))),
                                SecurityContextHolder::clearContext);
            } catch (JwtException | IllegalArgumentException e) {
                // Expired, malformed, or wrong-signature token: don't fail the filter chain from
                // inside a filter (that produces a confusing 500). Leave the context empty and
                // let the normal authorizeHttpRequests rules 401 the request downstream.
                SecurityContextHolder.clearContext();
            }
        }
        chain.doFilter(request, response);
    }

    /** Token times are whole seconds, so the change is compared at the same precision. */
    private static boolean issuedAfterLastChange(Claims claims, User user) {
        if (user.getCredentialsChangedAt() == null) return true;
        if (claims.getIssuedAt() == null) return false;
        return !claims.getIssuedAt().toInstant().isBefore(user.getCredentialsChangedAt().truncatedTo(ChronoUnit.SECONDS));
    }
}
