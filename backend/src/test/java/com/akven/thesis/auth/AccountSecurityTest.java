package com.akven.thesis.auth;

import com.akven.thesis.support.IntegrationTest;
import com.akven.thesis.user.Role;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Forgotten passwords, signing out, and what an attacker at the sign-in page meets. A mail server is configured (never reached). */
@ExtendWith(OutputCaptureExtension.class)
@TestPropertySource(properties = {"spring.mail.host=localhost", "akven.auth.max-failed-logins-per-address=12"})
class AccountSecurityTest extends IntegrationTest {

    private static final String OLD = "test-password-123";
    private static final String NEW = "three-warm-socks";
    private static int visitors;

    @Autowired private JdbcTemplate jdbc;

    private String email;
    private String address;

    @BeforeEach
    void newVisitor() {
        email = "reset-" + UUID.randomUUID().toString().substring(0, 8) + "@akven.test";
        address = "203.0.113." + (++visitors);
    }

    private ResultActions send(String path, Map<String, ?> body) throws Exception {
        return send(path, body, address);
    }

    private ResultActions send(String path, Map<String, ?> body, String from) throws Exception {
        return mockMvc.perform(post("/api/auth/" + path).contentType("application/json").content(objectMapper.writeValueAsString(body))
                .with(r -> { r.setRemoteAddr(from); return r; }));
    }

    private int login(String who, String password) throws Exception {
        return send("login", Map.of("email", who, "password", password)).andReturn().getResponse().getStatus();
    }

    /** Asks for a link and reads it out of the queued email, as the customer would. */
    private String link() throws Exception {
        send("password/forgot", Map.of("email", email, "lang", "ru")).andExpect(status().isAccepted());
        String body = jdbc.queryForObject("select body from outbound_email where to_address = ? and kind = 'PASSWORD_RESET' order by created_at desc limit 1", String.class, email);
        return body.replaceAll("(?s).*#t=([A-Za-z0-9_-]+).*", "$1");
    }

    private ResultActions reset(String token, String password) throws Exception {
        return send("password/reset", Map.of("token", token, "password", password, "lang", "en"));
    }

    @Test
    void theLinkSetsANewPasswordOnceAndEndsEveryOpenSession() throws Exception {
        String session = tokenForEmail(email, Role.CUSTOMER);
        jdbc.update("update app_user set credentials_changed_at = null where email = ?", email);
        String token = link();
        assertThat(token).hasSize(43);
        assertThat(jdbc.queryForList("select token_hash from password_reset_token", String.class)).doesNotContain(token);
        Thread.sleep(1100);   // token times are whole seconds

        reset(token, NEW).andExpect(status().isNoContent());
        assertThat(login(email, NEW)).isEqualTo(200);
        assertThat(login(email, OLD)).isEqualTo(401);
        getJson("/api/auth/me", session).andExpect(status().isUnauthorized());

        reset(token, "another-good-one").andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("RESET_LINK_BAD"));
        assertThat(login(email, NEW)).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from outbound_email where to_address = ? and kind = 'PASSWORD_CHANGED'", Integer.class, email)).isEqualTo(1);
    }

    @Test
    void theLinkEndsAfterThirtyMinutes() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        String token = link();
        String hash = PasswordResetService.hash(token);
        Map<String, Object> row = jdbc.queryForMap("select created_at, expires_at from password_reset_token where token_hash = ?", hash);
        assertThat(Duration.between(instant(row.get("created_at")), instant(row.get("expires_at")))).isEqualTo(Duration.ofMinutes(30));
        jdbc.update("update password_reset_token set expires_at = ? where token_hash = ?", Timestamp.from(Instant.now().minusSeconds(1)), hash);
        reset(token, NEW).andExpect(status().isBadRequest());
        assertThat(login(email, OLD)).isEqualTo(200);
    }

    private static Instant instant(Object o) {
        return o instanceof Timestamp t ? t.toInstant() : ((java.time.OffsetDateTime) o).toInstant();
    }

    @Test
    void aNewLinkReplacesTheOldOneAndAMadeUpLinkIsRefused() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        String first = link();
        String second = link();
        reset(first, NEW).andExpect(status().isBadRequest());
        reset("A".repeat(43), NEW).andExpect(status().isBadRequest());
        reset(second, NEW).andExpect(status().isNoContent());
    }

    @Test
    void ofTwoRequestsWithOneLinkAtTheSameMomentOnlyOneWins() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        String token = link();
        List<Integer> answers = together(6, () -> reset(token, NEW).andReturn().getResponse().getStatus());
        assertThat(answers).containsOnlyOnce(204);
    }

    @Test
    void theAnswerDoesNotTellWhoHasAnAccountAndTeamAccountsGetNoLink() throws Exception {
        String owner = "owner-" + email;
        tokenForEmail(owner, Role.ADMIN);
        send("password/forgot", Map.of("email", "nobody-" + email)).andExpect(status().isAccepted());
        send("password/forgot", Map.of("email", owner)).andExpect(status().isAccepted());
        assertThat(jdbc.queryForObject("select count(*) from outbound_email where to_address in (?, ?)", Integer.class, "nobody-" + email, owner)).isZero();
    }

    @Test
    void askingForLinksIsLimitedPerVisitorAndPerMailbox() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        for (int i = 0; i < 5; i++) send("password/forgot", Map.of("email", email)).andExpect(status().isAccepted());
        send("password/forgot", Map.of("email", email)).andExpect(status().isTooManyRequests());
        assertThat(jdbc.queryForObject("select count(*) from outbound_email where to_address = ?", Integer.class, email)).isEqualTo(3);
    }

    @Test
    void theTeamCannotReadAResetLinkInTheAdmin() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        String token = link();
        String list = getJson("/api/admin/emails", tokenFor(Role.STAFF)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(list).contains(email).contains("PASSWORD_RESET").doesNotContain(token).doesNotContain("#t=" + token);
    }

    @Test
    void theFirstPasswordsPeopleTryAreRefused() throws Exception {
        for (String weak : List.of("password123", "12345678", "aaaaaaaa", "abababab", email)) {
            send("register", Map.of("email", email, "password", weak)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSWORD_COMMON"));
        }
        send("register", Map.of("email", email, "password", NEW)).andExpect(status().isCreated());
    }

    @Test
    void signingOutEndsTheTokenOnTheServerButNotTheOtherDevice() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        String phone = "Bearer " + json(send("login", Map.of("email", email, "password", OLD))).get("token").asText();
        String laptop = "Bearer " + json(send("login", Map.of("email", email, "password", OLD))).get("token").asText();
        mockMvc.perform(post("/api/auth/logout").header("Authorization", phone)).andExpect(status().isNoContent());
        getJson("/api/auth/me", phone).andExpect(status().isUnauthorized());
        getJson("/api/auth/me", laptop).andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/logout")).andExpect(status().isUnauthorized());
    }

    /** One common password tried on a list of emails never reaches the limit of any single account. */
    @Test
    void oneAddressTryingManyAccountsIsStopped() throws Exception {
        for (int i = 0; i < 12; i++) assertThat(login(i + email, "summer-2026")).isEqualTo(401);
        assertThat(login("next" + email, "summer-2026")).isEqualTo(429);
        address = "203.0.113.250";
        assertThat(login("next" + email, "summer-2026")).isEqualTo(401);
    }

    @Test
    void aBurstOfGuessesAtTheSameMomentGetsNoMoreThanTheLimit() throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        List<Integer> answers = together(20, () -> login(email, "wrong-guess-" + UUID.randomUUID()));
        assertThat(answers.stream().filter(s -> s == 401).count()).isEqualTo(5);
        assertThat(answers.stream().filter(s -> s == 429).count()).isEqualTo(15);
    }

    private static <T> List<T> together(int n, Callable<T> job) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(n);
        try {
            List<T> out = new java.util.ArrayList<>();
            for (Future<T> f : pool.invokeAll(java.util.Collections.nCopies(n, job))) out.add(f.get());
            return out;
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void aLockoutIsWrittenDownWithoutThePasswordOrTheWholeEmail(CapturedOutput output) throws Exception {
        tokenForEmail(email, Role.CUSTOMER);
        for (int i = 0; i < 7; i++) login(email, "my-secret-guess");
        assertThat(output).contains("SUSPICIOUS: too many failed sign-ins for r***@akven.test from " + address);
        assertThat(output.toString().split("SUSPICIOUS: too many failed", -1)).hasSize(2);   // once, not per refused attempt
        assertThat(output).doesNotContain("my-secret-guess").doesNotContain(email);
        assertThat(jdbc.queryForObject("select count(*) from audit_log_entry where action = 'LOGIN_LOCKED' and after_state like ?", Integer.class, "%" + email + "%")).isEqualTo(1);
    }

    /** A token another service or an attacker signed, or one with "alg": "none", is no session. */
    @Test
    void forgedTokensAreRefused() throws Exception {
        String real = tokenForEmail(email, Role.ADMIN).substring(7);
        String[] p = real.split("\\.");
        java.util.Base64.Encoder b = java.util.Base64.getUrlEncoder().withoutPadding();
        String none = b.encodeToString("{\"alg\":\"none\"}".getBytes()) + "." + p[1] + ".";
        String raised = p[0] + "." + b.encodeToString(new String(java.util.Base64.getUrlDecoder().decode(p[1])).replace("ADMIN", "SUPER_ADMIN").getBytes()) + "." + p[2];
        String jwe = b.encodeToString("{\"alg\":\"dir\",\"enc\":\"A256GCM\",\"zip\":\"DEF\"}".getBytes()) + ".." + p[1] + "." + p[1] + "." + p[2];
        for (String forged : List.of(none, raised, jwe, "x.y.z")) {
            getJson("/api/admin/orders", "Bearer " + forged).andExpect(status().isUnauthorized());
        }
    }
}
