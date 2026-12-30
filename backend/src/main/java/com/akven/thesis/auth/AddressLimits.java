package com.akven.thesis.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;

/**
 * The limits of the sign-in pages that do not depend on the account: failed sign-ins of one address over all accounts,
 * and password reset links asked for and used. The address limit is generous, because many shoppers at the bazaar share
 * one mobile network address. In memory and per instance, like the other limiters.
 */
@Component
public class AddressLimits {

    private final LoginAttemptService login;
    private final LoginAttemptService resetRequests;
    private final LoginAttemptService resetEmails;
    private final LoginAttemptService resets;

    public AddressLimits(@Value("${akven.auth.max-failed-logins-per-address:30}") int failedLogins,
                         @Value("${akven.auth.lockout-minutes:15}") long lockoutMinutes,
                         @Value("${akven.auth.max-reset-requests-per-hour:5}") int resetRequests) {
        Clock clock = Clock.systemUTC();
        Duration hour = Duration.ofHours(1);
        this.login = new LoginAttemptService(failedLogins, Duration.ofMinutes(lockoutMinutes), clock);
        this.resetRequests = new LoginAttemptService(resetRequests, hour, clock);
        this.resetEmails = new LoginAttemptService(3, hour, clock);
        this.resets = new LoginAttemptService(20, hour, clock);
    }

    LoginAttemptService login() { return login; }
    LoginAttemptService resetRequests() { return resetRequests; }
    LoginAttemptService resetEmails() { return resetEmails; }
    LoginAttemptService resets() { return resets; }
}
