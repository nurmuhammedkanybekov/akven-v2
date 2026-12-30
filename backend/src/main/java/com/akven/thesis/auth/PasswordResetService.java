package com.akven.thesis.auth;

import com.akven.thesis.audit.AuditService;
import com.akven.thesis.common.BusinessRuleException;
import com.akven.thesis.notify.EmailSender;
import com.akven.thesis.notify.Notifier;
import com.akven.thesis.user.PasswordRules;
import com.akven.thesis.user.Role;
import com.akven.thesis.user.User;
import com.akven.thesis.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;

/**
 * "I forgot my password", for customers: a link by email that works once and for 30 minutes. The answer to a request
 * is the same whether or not the email has an account. A new password signs the account out everywhere.
 *
 * <p>Team accounts get no link: whoever got into a team member's mailbox would own the shop. The super admin sets
 * their passwords in the admin.
 */
@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final PasswordEncoder encoder;
    private final Notifier notifier;
    private final EmailSender mail;
    private final AuditService audit;
    private final Duration validFor;
    private final SecureRandom random = new SecureRandom();

    public PasswordResetService(UserRepository users, PasswordResetTokenRepository tokens, PasswordEncoder encoder,
                                Notifier notifier, EmailSender mail, AuditService audit,
                                @Value("${akven.auth.reset-link-minutes:30}") long minutes) {
        this.users = users;
        this.tokens = tokens;
        this.encoder = encoder;
        this.notifier = notifier;
        this.mail = mail;
        this.audit = audit;
        this.validFor = Duration.ofMinutes(minutes);
    }

    /** Without a mail server no link can arrive, and the page says so (the same for every email) instead of promising one. */
    public void requireMail() {
        if (!"SMTP".equals(mail.mode())) {
            throw new BusinessRuleException("RESET_NO_MAIL", Map.of(), "The shop cannot send emails right now. Write to the family: an owner can set a new password for you.");
        }
    }

    @Transactional
    public void request(String email, String lang) {
        User user = users.findByEmail(email.strip().toLowerCase(Locale.ROOT))
                .filter(u -> u.isActive() && u.getRole() == Role.CUSTOMER).orElse(null);
        if (user == null) return;
        byte[] secret = new byte[32];
        random.nextBytes(secret);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        Instant now = Instant.now();
        tokens.forget(user.getId(), now);
        tokens.save(new PasswordResetToken(user.getId(), hash(token), now, now.plus(validFor)));
        notifier.passwordReset(user.getEmail(), lang, token, validFor.toMinutes());
    }

    /** Sets the new password and returns whose it was. A used, expired, replaced or made-up link all fail the same way. */
    @Transactional
    public String reset(String token, String newPassword, String lang) {
        String hash = hash(token);
        Instant now = Instant.now();
        PasswordResetToken link = tokens.findByTokenHash(hash).orElseThrow(PasswordResetService::badLink);
        User user = users.findById(link.getUserId())
                .filter(u -> u.isActive() && u.getRole() == Role.CUSTOMER)
                // An owner set another password, or switched the account off, after this link was sent.
                .filter(u -> u.getCredentialsChangedAt() == null || !link.getCreatedAt().isBefore(u.getCredentialsChangedAt()))
                .orElseThrow(PasswordResetService::badLink);
        PasswordRules.check(newPassword, user.getEmail());   // before the link is used up: a refused password can be corrected
        if (tokens.useUp(hash, now) != 1) throw badLink();
        user.changePassword(encoder.encode(newPassword));
        users.save(user);
        audit.record(user.getEmail(), "PASSWORD_RESET_BY_EMAIL", "USER", user.getId(), null, Map.of("email", user.getEmail()));
        notifier.passwordChanged(user.getEmail(), lang);
        log.info("Password changed through a reset link for {}", LoginLog.masked(user.getEmail()));
        return user.getEmail();
    }

    private static BusinessRuleException badLink() {
        return new BusinessRuleException("RESET_LINK_BAD", Map.of(), "This link has expired or was already used. Ask for a new one.");
    }

    static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
