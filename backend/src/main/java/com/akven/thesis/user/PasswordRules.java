package com.akven.thesis.user;

import com.akven.thesis.common.BusinessRuleException;

import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Refuses the passwords an attacker tries first: the most common ones of at least 8 characters, one character or a short
 * run repeated, and the person's own email. Length is checked by the request classes. No rules about capitals or
 * symbols: they make people write "Password1!".
 */
public final class PasswordRules {

    private static final Set<String> COMMON = Set.of(
            "password", "password1", "password12", "password123", "password1234", "passw0rd", "p@ssw0rd", "p@ssword",
            "12345678", "123456789", "1234567890", "12345678910", "0123456789", "987654321", "87654321", "0987654321",
            "123123123", "1234512345", "1q2w3e4r", "1q2w3e4r5t", "1qaz2wsx", "qazwsxedc", "q1w2e3r4", "zaq12wsx",
            "qwertyui", "qwertyuiop", "qwerty12", "qwerty123", "qwerty1234", "qwerty12345", "asdfghjk", "asdfghjkl", "zxcvbnm1",
            "abcd1234", "abc12345", "abc123456", "aa123456", "a1234567", "a12345678", "123456789a", "iloveyou", "iloveyou1",
            "sunshine", "princess", "football", "baseball", "superman", "whatever", "trustno1", "welcome1", "letmein1",
            "admin123", "admin1234", "administrator", "changeme", "changeme1", "test1234", "bishkek1", "bishkek123", "kyrgyzstan",
            "йцукенгш", "йцукенгшщз", "пароль123", "любимая1");

    private PasswordRules() {
    }

    public static void check(String password, String email) {
        String p = password.strip().toLowerCase(Locale.ROOT);
        String mail = email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
        boolean own = !mail.isEmpty() && (p.equals(mail) || p.equals(mail.substring(0, Math.max(0, mail.indexOf('@')))));
        if (COMMON.contains(p) || own || p.matches("(.{1,3})\\1+")) {
            throw new BusinessRuleException("PASSWORD_COMMON", Map.of(), "This password is one of the first that people try. Choose another, for example three words together.");
        }
    }
}
