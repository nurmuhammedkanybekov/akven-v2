package com.akven.thesis.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, UUID> {

    Optional<PasswordResetToken> findByTokenHash(String tokenHash);

    /** Uses the link up, in one statement: of two requests with the same link at the same moment, only one gets a 1. */
    @Modifying(flushAutomatically = true)
    @Query("update PasswordResetToken t set t.usedAt = :now where t.tokenHash = :hash and t.usedAt is null and t.expiresAt > :now")
    int useUp(String hash, Instant now);

    /** A new link replaces the person's earlier ones, and links that have run out are not worth keeping. */
    @Modifying(flushAutomatically = true)
    @Query("delete from PasswordResetToken t where t.userId = :user or t.expiresAt < :now")
    void forget(UUID user, Instant now);
}
