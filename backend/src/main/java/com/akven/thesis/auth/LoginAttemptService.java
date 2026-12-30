package com.akven.thesis.auth;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Brute-force protection for login: after N failed attempts from one client address for one
 * account, further attempts are refused until the oldest failure ages out of the window.
 * Keyed on address AND account so a stranger cannot lock a customer out by typing their email.
 *
 * In-memory and per instance, which is correct for this deployment (one backend). Behind a
 * load balancer this would move to a shared store (Redis or the database).
 */
@Service
public class LoginAttemptService {

    private final Map<String, Deque<Instant>> failures = new ConcurrentHashMap<>();
    private final int maxFailures;
    private final Duration window;
    private final Clock clock;

    @Autowired
    public LoginAttemptService(@Value("${akven.auth.max-failed-logins:5}") int maxFailures,
                               @Value("${akven.auth.lockout-minutes:15}") long lockoutMinutes) {
        this(maxFailures, Duration.ofMinutes(lockoutMinutes), Clock.systemUTC());
    }

    LoginAttemptService(int maxFailures, Duration window, Clock clock) {
        this.maxFailures = maxFailures;
        this.window = window;
        this.clock = clock;
    }

    static String key(String clientAddress, String email) {
        return clientAddress + "|" + email;
    }

    /** Seconds until another attempt is allowed, or 0 when the client may try now. */
    public long secondsUntilAllowed(String key) {
        Deque<Instant> recent = prune(key);
        if (recent == null || recent.size() < maxFailures) {
            return 0;
        }
        Instant unlocksAt = recent.peekFirst().plus(window);
        return Math.max(1, Duration.between(clock.instant(), unlocksAt).toSeconds());
    }

    /** Above this many remembered keys, those whose window has passed are forgotten, so memory cannot grow without end. */
    static final int SWEEP_AT = 10_000;

    public void recordFailure(String key) {
        if (failures.size() > SWEEP_AT) {
            for (String k : failures.keySet()) prune(k);
        }
        // Use the deque computeIfAbsent returns: a second lookup could find it pruned away by another thread.
        Deque<Instant> recent = failures.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (recent) {
            recent.addLast(clock.instant());
            failures.putIfAbsent(key, recent);
        }
    }

    /**
     * Takes one attempt before the password is checked, and returns 0, or refuses and returns the seconds to wait.
     * Counting first matters: with "check, then count the failure", a hundred requests sent at the same moment would
     * all be checked before the first failure was counted.
     */
    public long take(String key) {
        if (failures.size() > SWEEP_AT) {
            for (String k : failures.keySet()) prune(k);
        }
        long[] wait = {0};
        failures.compute(key, (k, seen) -> {
            Deque<Instant> recent = seen == null ? new ArrayDeque<>() : seen;
            synchronized (recent) {
                Instant now = clock.instant();
                while (!recent.isEmpty() && recent.peekFirst().isBefore(now.minus(window))) recent.pollFirst();
                if (recent.size() >= maxFailures) wait[0] = Math.max(1, Duration.between(now, recent.peekFirst().plus(window)).toSeconds());
                else recent.addLast(now);
            }
            return recent;
        });
        return wait[0];
    }

    /** Gives one taken attempt back: it was not a failure. */
    public void giveBack(String key) {
        failures.computeIfPresent(key, (k, recent) -> {
            synchronized (recent) {
                recent.pollLast();
                return recent.isEmpty() ? null : recent;
            }
        });
    }

    /** How many attempts are counted against this key now. */
    public int counted(String key) {
        Deque<Instant> recent = prune(key);
        if (recent == null) return 0;
        synchronized (recent) {
            return recent.size();
        }
    }

    int max() {
        return maxFailures;
    }

    int remembered() {
        return failures.size();
    }

    public void recordSuccess(String key) {
        failures.remove(key);
    }

    private Deque<Instant> prune(String key) {
        Deque<Instant> recent = failures.get(key);
        if (recent == null) {
            return null;
        }
        synchronized (recent) {
            Instant cutoff = clock.instant().minus(window);
            while (!recent.isEmpty() && recent.peekFirst().isBefore(cutoff)) {
                recent.pollFirst();
            }
            if (recent.isEmpty()) {
                failures.remove(key);
                return null;
            }
            return recent;
        }
    }
}
