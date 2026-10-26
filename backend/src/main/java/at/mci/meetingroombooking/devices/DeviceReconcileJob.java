package at.mci.meetingroombooking.devices;

import java.util.concurrent.TimeUnit;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Abgleich alle 30 s: schaltet ab, wenn eine Buchung ohne Ereignis endet, beendet den Lüftungsnachlauf und
 * wiederholt unbestätigte Befehle. Mit ShedLock nur auf einer Instanz. In Tests ausgeschaltet (Profil
 * {@code test}); dort ruft der Test {@link DeviceService#reconcileAndSendAll()} selbst auf.
 */
@Component
@Profile("!test")
class DeviceReconcileJob {

    private final DeviceService devices;

    DeviceReconcileJob(DeviceService devices) {
        this.devices = devices;
    }

    @Scheduled(fixedDelay = 30, initialDelay = 30, timeUnit = TimeUnit.SECONDS)
    @SchedulerLock(name = "deviceReconcile", lockAtLeastFor = "PT20S", lockAtMostFor = "PT2M")
    void run() {
        devices.scheduleReconcileAll();
    }
}
