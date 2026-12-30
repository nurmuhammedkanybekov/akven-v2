package com.akven.thesis.negotiation;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;

/**
 * How many times a day the chat may ask the language model, for the whole shop. The limit per customer is not enough:
 * every call costs money, and one person can open many accounts. When the day is used up, the rules answer instead.
 */
class ModelBudget {

    private static final Logger log = LoggerFactory.getLogger(ModelBudget.class);

    private final int perDay;
    private final Clock clock;
    private final Deque<Instant> calls = new ArrayDeque<>();
    private boolean warned;

    ModelBudget(int perDay, Clock clock) {
        this.perDay = perDay;
        this.clock = clock;
    }

    synchronized boolean take() {
        Instant now = clock.instant();
        while (!calls.isEmpty() && calls.peekFirst().isBefore(now.minus(Duration.ofDays(1)))) calls.pollFirst();
        if (calls.size() >= perDay) {
            if (!warned) log.warn("The language model was asked {} times in 24 hours, the limit: the rules answer the chat for now.", perDay);
            warned = true;
            return false;
        }
        warned = false;
        calls.addLast(now);
        return true;
    }
}
