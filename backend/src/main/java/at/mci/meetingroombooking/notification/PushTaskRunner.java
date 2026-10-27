package at.mci.meetingroombooking.notification;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;

/**
 * Sendet Web Push auf einem eigenen Thread, damit Anfragen (Auschecken, Storno, Buchen) und Jobs nicht auf die
 * Push-Dienste warten (bis zu {@link WebPushClient#REQUEST_TIMEOUT} pro Gerät). In Tests läuft er im aufrufenden
 * Thread ({@code TestcontainersConfiguration}).
 */
@Component
public class PushTaskRunner implements DisposableBean {

    private static final Logger log = LoggerFactory.getLogger(PushTaskRunner.class);

    private final ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "push");
        thread.setDaemon(true);
        return thread;
    });

    public void submit(Runnable task) {
        executor.execute(() -> {
            try {
                task.run();
            } catch (RuntimeException e) {
                log.error("Push-Aufgabe fehlgeschlagen", e);
            }
        });
    }

    @Override
    public void destroy() throws InterruptedException {
        executor.shutdown();
        if (!executor.awaitTermination(10, TimeUnit.SECONDS)) {
            executor.shutdownNow();
        }
    }
}
