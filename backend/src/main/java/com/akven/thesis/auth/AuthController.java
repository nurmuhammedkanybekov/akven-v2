package com.akven.thesis.auth;

import com.akven.thesis.config.JwtService;
import com.akven.thesis.config.SignedOut;
import com.akven.thesis.user.PasswordRules;
import com.akven.thesis.user.Role;
import com.akven.thesis.user.User;
import com.akven.thesis.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

/**
 * Registration and login — every protected route downstream needs the token
 * this issues. Deliberately thin: password verification is delegated to
 * Spring Security's AuthenticationManager (see SecurityConfig and
 * UserDetailsServiceImpl); this controller only turns a successful
 * authentication into a JWT via JwtService.
 *
 * /register is customer self-service only (Role.CUSTOMER, hardcoded) — staff
 * and admin accounts are provisioned by seed data / a future admin-only
 * endpoint, never by public self-registration.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final LoginAttemptService loginAttempts;
    private final RegistrationLimiter registrations;
    private final AddressLimits addresses;
    private final LoginLog loginLog;
    private final PasswordResetService resets;
    private final SignedOut signedOut;

    public AuthController(UserRepository userRepository, PasswordEncoder passwordEncoder,
                           AuthenticationManager authenticationManager, JwtService jwtService,
                           LoginAttemptService loginAttempts, RegistrationLimiter registrations,
                           AddressLimits addresses, LoginLog loginLog, PasswordResetService resets, SignedOut signedOut) {
        this.signedOut = signedOut;
        this.addresses = addresses;
        this.loginLog = loginLog;
        this.resets = resets;
        this.loginAttempts = loginAttempts;
        this.registrations = registrations;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request,
                                                 HttpServletRequest http) {
        long retryAfter = registrations.take(http.getRemoteAddr());
        if (retryAfter > 0) {
            return tooMany(retryAfter);
        }
        String email = request.email().trim().toLowerCase();
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
        PasswordRules.check(request.password(), email);
        User user = new User(email, passwordEncoder.encode(request.password()), Role.CUSTOMER);
        userRepository.save(user);
        String token = jwtService.generateToken(user);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new AuthResponse(token, user.getEmail(), user.getRole().name()));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                              HttpServletRequest http) {
        String email = request.email().trim().toLowerCase();
        String attemptKey = LoginAttemptService.key(http.getRemoteAddr(), email);
        String address = http.getRemoteAddr();
        // Two limits: this account from this address, and all accounts together from this address (one common password
        // tried on a list of emails). Both are counted before the password is checked; see LoginAttemptService.take.
        long retryAfter = addresses.login().take(address);
        if (retryAfter > 0) return tooMany(retryAfter);
        retryAfter = loginAttempts.take(attemptKey);
        if (retryAfter > 0) {
            addresses.login().giveBack(address);
            return tooMany(retryAfter);
        }
        try {
            Authentication auth = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.password()));
            // DaoAuthenticationProvider swaps the principal for the UserDetails it loaded,
            // so auth.getName() is the canonical (lowercased) email UserDetailsServiceImpl used.
            User user = userRepository.findByEmail(auth.getName()).orElseThrow();
            String token = jwtService.generateToken(user);
            loginLog.succeeded(user, address, loginAttempts.counted(attemptKey) - 1);
            loginAttempts.recordSuccess(attemptKey);
            addresses.login().giveBack(address);
            return ResponseEntity.ok(new AuthResponse(token, user.getEmail(), user.getRole().name()));
        } catch (BadCredentialsException e) {
            loginLog.failed(email, address);
            if (loginAttempts.counted(attemptKey) == loginAttempts.max()) loginLog.locked(email, address);
            if (addresses.login().counted(address) == addresses.login().max()) loginLog.addressLocked(address);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
    }

    /** Sends a reset link when the email has a customer account. Always the same answer, whether or not it has one. */
    @PostMapping("/password/forgot")
    public ResponseEntity<Void> forgot(@Valid @RequestBody ForgotRequest request, HttpServletRequest http) {
        resets.requireMail();
        long retryAfter = addresses.resetRequests().take(http.getRemoteAddr());
        if (retryAfter > 0) return tooMany(retryAfter);
        // Per email too, so many addresses together cannot fill one person's mailbox. Refused in silence: a 429 here
        // could be told apart from the usual answer.
        String email = request.email().strip().toLowerCase();
        if (addresses.resetEmails().take(email) == 0) resets.request(email, request.lang());
        return ResponseEntity.accepted().build();
    }

    /** Sets a new password with the link's token. The link works once; every open session of the account ends. */
    @PostMapping("/password/reset")
    public ResponseEntity<Void> reset(@Valid @RequestBody ResetRequest request, HttpServletRequest http) {
        String address = http.getRemoteAddr();
        long retryAfter = addresses.resets().take(address);
        if (retryAfter > 0) return tooMany(retryAfter);
        String email = resets.reset(request.token(), request.password(), request.lang());
        loginAttempts.recordSuccess(LoginAttemptService.key(address, email));   // the old password's failures no longer count
        return ResponseEntity.noContent().build();
    }

    /** Ends this token on the server, so a copy of it is worth nothing after signing out. */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader("Authorization") String header) {
        signedOut.add(header.substring("Bearer ".length()));
        return ResponseEntity.noContent().build();
    }

    private static <T> ResponseEntity<T> tooMany(long retryAfter) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).header("Retry-After", String.valueOf(retryAfter)).build();
    }

    /** Lets the frontend re-establish "who's logged in" from a stored token without re-authenticating. */
    @GetMapping("/me")
    public ResponseEntity<MeResponse> me(Authentication authentication) {
        return userRepository.findByEmail(authentication.getName())
                .map(user -> ResponseEntity.ok(new MeResponse(user.getEmail(), user.getRole().name())))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    /**
     * BCrypt reads only the first 72 bytes of a password, so a longer one would be cut without a word: the limit is said
     * out loud instead. It also keeps a megabyte-long "password" from being hashed at all.
     */
    public record RegisterRequest(@Email @NotBlank @Size(max = 254) String email, @NotBlank @Size(min = 8, max = 72) String password) {}
    public record LoginRequest(@Email @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 200) String password) {}
    public record ForgotRequest(@Email @NotBlank @Size(max = 254) String email, @Size(max = 2) String lang) {}
    public record ResetRequest(@NotBlank @Size(max = 100) String token, @NotBlank @Size(min = 8, max = 72) String password, @Size(max = 2) String lang) {}
    public record AuthResponse(String token, String email, String role) {}
    public record MeResponse(String email, String role) {}
}
