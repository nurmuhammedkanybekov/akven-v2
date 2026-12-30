package com.akven.thesis.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;

/**
 * Limits how many accounts one client address can create in an hour, so a script cannot fill the customer list.
 * The limit is generous because many shoppers at the bazaar share one mobile network address. Same sliding window as
 * the login protection, counted per address only.
 */
@Component
public class RegistrationLimiter {

    private final LoginAttemptService window;

    public RegistrationLimiter(@Value("${akven.auth.max-registrations-per-hour:30}") int maxPerHour) {
        this.window = new LoginAttemptService(maxPerHour, Duration.ofHours(1), Clock.systemUTC());
    }

    /**
     * Counts one attempt and returns 0, or refuses and returns the seconds to wait. Every attempt counts, also one for an
     * email that is taken: otherwise the form would tell a script, without limit, who has an account.
     */
    public long take(String clientAddress) {
        return window.take(clientAddress);
    }
}
