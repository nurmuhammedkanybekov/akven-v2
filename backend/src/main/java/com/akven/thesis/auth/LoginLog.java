package com.akven.thesis.auth;

import com.akven.thesis.audit.AuditService;
import com.akven.thesis.user.Role;
import com.akven.thesis.user.User;
import com.akven.thesis.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * What the shop writes down about sign-ins: failures, lockouts and every sign-in of the team, with the visitor's
 * address. A lockout also goes to the audit log, where the super admin sees it. Never a password or a token, and the
 * email only in part: people do type their password into the wrong field.
 */
@Component
public class LoginLog {

    private static final Logger log = LoggerFactory.getLogger(LoginLog.class);

    private final AuditService audit;
    private final UserRepository users;

    public LoginLog(AuditService audit, UserRepository users) {
        this.audit = audit;
        this.users = users;
    }

    void failed(String email, String address) {
        log.warn("Sign-in failed for {} from {}", masked(email), address);
    }

    /** Called once per lockout, not for every refused attempt after it, so an attacker cannot fill the log. */
    @Transactional
    public void locked(String email, String address) {
        log.warn("SUSPICIOUS: too many failed sign-ins for {} from {}, locked for a while", masked(email), address);
        users.findByEmail(email).ifPresent(u ->
                audit.recordAsGuest("LOGIN_LOCKED", "USER", u.getId(), null, Map.of("email", u.getEmail(), "address", address)));
    }

    void addressLocked(String address) {
        log.warn("SUSPICIOUS: too many failed sign-ins from {} across accounts, the address is locked for a while", address);
    }

    void succeeded(User user, String address, int failuresBefore) {
        if (user.getRole() != Role.CUSTOMER) log.info("Team sign-in: {} ({}) from {}", masked(user.getEmail()), user.getRole(), address);
        if (failuresBefore >= 3) log.warn("SUSPICIOUS: {} signed in from {} after {} failed attempts", masked(user.getEmail()), address, failuresBefore);
    }

    /** "aida@mail.com" becomes "a***@mail.com". */
    static String masked(String email) {
        int at = email.indexOf('@');
        return at < 1 ? "***" : email.charAt(0) + "***" + email.substring(at).replaceAll("[^A-Za-z0-9.@-]", "?");
    }
}
