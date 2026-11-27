package at.mci.meetingroombooking.notification;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

/** Bug INT-98: nur die Push-Dienste der Browser, keine internen Adressen. */
class PushEndpointsTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "https://fcm.googleapis.com/fcm/send/abc",
            "https://fcm.googleapis.com/wp/abc",
            "https://FCM.GoogleAPIs.com/fcm/send/abc",
            "https://updates.push.services.mozilla.com/wpush/v2/abc",
            "https://wns2-db5p.notify.windows.com/w/?token=abc",
            "https://web.push.apple.com/abc",
            "https://web.push.apple.com:443/abc",
            " https://fcm.googleapis.com/fcm/send/abc "})
    void allowsThePushServicesOfTheBrowsers(String endpoint) {
        assertThat(PushEndpoints.isAllowed(endpoint)).isTrue();
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {
            "http://fcm.googleapis.com/fcm/send/abc",
            "https://localhost/push",
            "https://127.0.0.1/push",
            "https://10.0.0.1/push",
            "https://[::1]/push",
            "https://backend:8080/actuator",
            "https://postgres/x",
            "https://push.example.org/x",
            "https://fcm.googleapis.com.example.org/fcm/send/abc",
            "https://evilfcm.googleapis.com/fcm/send/abc",
            "https://push.services.mozilla.com/wpush/abc",
            "https://notify.windows.com.example.org/w/abc",
            "https://apple.com/abc",
            "https://fcm.googleapis.com:8443/fcm/send/abc",
            "https://jemand@fcm.googleapis.com/fcm/send/abc",
            "https://jemand:geheim@web.push.apple.com/abc",
            "https:///abc",
            "kein url",
            "https://fcm.googleapis.com/ mit Leerzeichen"})
    void rejectsEverythingElse(String endpoint) {
        assertThat(PushEndpoints.isAllowed(endpoint)).isFalse();
    }
}
