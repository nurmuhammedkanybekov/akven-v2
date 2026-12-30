package com.akven.thesis.order;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A reservation holds socks for free, so orders are counted for an account as they are for a guest's address. */
class CheckoutLimitTest {

    @Test
    void anAccountIsLimitedLikeAGuestAndOthersAreNotAffected() {
        GuestLimiter limiter = new GuestLimiter(2, 5, java.time.Clock.systemUTC());
        limiter.checkout("account:aida@akven.test");
        limiter.checkout("account:aida@akven.test");
        assertThatThrownBy(() -> limiter.checkout("account:aida@akven.test")).hasMessageContaining("Too many orders");
        limiter.checkout("account:bek@akven.test");
        limiter.checkout("203.0.113.7");
    }
}
