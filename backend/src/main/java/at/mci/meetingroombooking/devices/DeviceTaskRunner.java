package at.mci.meetingroombooking.devices;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;

/**
 * Führt Geräte-Aufgaben nacheinander auf einem eigenen Thread aus. Ein einzelner Thread hält die Reihenfolge ein
 * (Check-in und sofortiges Auschecken überholen sich nicht) und hält langsame Adapter (KNX: bis zu Sekunden pro
 * Befehl) aus den Anfragen und Datenbank-Transaktionen heraus.
 */
@Component
public class DeviceTaskRunner implements DisposableBean {

    private static final Logger log = LoggerFactory.getLogger(DeviceTaskRunner.class);

    private final ExecutorService executor = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "devices");
        thread.setDaemon(true);
        return thread;
    });

    public void submit(Runnable task) {
        executor.execute(() -> {
            try {
                task.run();
            } catch (RuntimeException e) {
                log.error("Geräte-Aufgabe fehlgeschlagen", e);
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
