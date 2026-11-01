package at.mci.meetingroombooking.devices;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

/** Abgleich aller Räume: höchstens einer wartet oder läuft, auch wenn ein Adapter hängt. */
class DeviceServiceTest {

    /** Geräte-Thread, der Aufgaben nur sammelt: so, als hinge der erste Abgleich am Pi. */
    static class StuckRunner extends DeviceTaskRunner {

        final List<Runnable> queued = new ArrayList<>();

        @Override
        public void submit(Runnable task) {
            queued.add(task);
        }
    }

    private final StuckRunner runner = new StuckRunner();
    private final DeviceService service = new DeviceService(mock(RoomDeviceStateRepository.class),
            mock(DeviceEventRepository.class), mock(RoomRepository.class), mock(DeviceBookingQueries.class),
            mock(RoomDeviceController.class), runner, new DevicesProperties(10, null, null), Clock.systemUTC(),
            mock(PlatformTransactionManager.class));

    @Test
    void secondReconcileIsNotQueuedWhileTheFirstIsPending() {
        service.scheduleReconcileAll();
        service.scheduleReconcileAll();
        service.scheduleReconcileAll();

        assertThat(runner.queued).hasSize(1);
    }

    @Test
    void nextReconcileIsQueuedOnceTheFirstHasRun() {
        service.scheduleReconcileAll();
        runner.queued.remove(0).run();

        service.scheduleReconcileAll();

        assertThat(runner.queued).hasSize(1);
    }
}
