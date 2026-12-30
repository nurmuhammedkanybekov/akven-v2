package com.akven.thesis.config;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;

/** The login tokens that were signed out before they expired. */
@Service
public class SignedOut {

    private final RevokedTokenRepository revoked;
    private final JwtService jwt;

    public SignedOut(RevokedTokenRepository revoked, JwtService jwt) {
        this.revoked = revoked;
        this.jwt = jwt;
    }

    public boolean contains(String token) {
        return revoked.existsById(hash(token));
    }

    @Transactional
    public void add(String token) {
        revoked.forgetExpired(Instant.now());
        revoked.save(new RevokedToken(hash(token), jwt.parseClaims(token).getExpiration().toInstant()));
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
