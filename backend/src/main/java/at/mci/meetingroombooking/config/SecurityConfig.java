package at.mci.meetingroombooking.config;

import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Zustandslose API mit Bearer-Token (JWT). Öffentlich: Login, Health, API-Doku und lesend die Türanzeige
 * eines Raums ({@code GET /api/v1/display/rooms/{id}}, Kiosk-Tablet an der Tür, ohne Personendaten). Ohne JWT, aber
 * mit dem geheimen Schlüssel im Link: das Kalender-Abo ({@code GET} und {@code HEAD /api/v1/bookings/me.ics?token=…},
 * INT-41), das {@code CalendarController} selbst prüft.
 * {@code /api/v1/admin/**} nur für Admins; alles andere für angemeldete Nutzer.
 */
@Configuration
@EnableMethodSecurity
@SecurityScheme(name = "bearer", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class SecurityConfig {

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthenticationConverter jwtAuthenticationConverter)
            throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/auth/login").permitAll()
                        .requestMatchers("/actuator/health/**", "/actuator/info").permitAll()
                        .requestMatchers("/swagger-ui", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        // Türanzeige: nur lesen und nur die Anzeige eines Raums. Schreibende Methoden und alles,
                        // was später unter /display dazukommt, fallen unten auf „angemeldet“
                        .requestMatchers(HttpMethod.GET, "/api/v1/display/rooms/*").permitAll()
                        // Kalender-Abo: Kalender-Apps schicken kein Bearer-Token, der Schlüssel steht im Link und
                        // öffnet nur dieses Abo (CalendarFeedService). Genau dieser Pfad, nur lesen. HEAD auch:
                        // Spring beantwortet es wie GET ohne Inhalt, und manche Clients fragen so erst nach
                        .requestMatchers(HttpMethod.GET, "/api/v1/bookings/me.ics").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/api/v1/bookings/me.ics").permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
