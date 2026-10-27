package at.mci.meetingroombooking.notification;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/** Sendet nach dem Commit einer neuen Benachrichtigung den Push, auf dem Push-Thread ({@link PushTaskRunner}). */
@Component
class PushDispatcher {

    private final NotificationService notifications;
    private final PushTaskRunner runner;
    private final VapidProperties vapid;

    PushDispatcher(NotificationService notifications, PushTaskRunner runner, VapidProperties vapid) {
        this.notifications = notifications;
        this.runner = runner;
        this.vapid = vapid;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void on(NotificationCreated event) {
        if (vapid.enabled()) {
            runner.submit(() -> notifications.send(event.userId(), event.message()));
        }
    }
}
