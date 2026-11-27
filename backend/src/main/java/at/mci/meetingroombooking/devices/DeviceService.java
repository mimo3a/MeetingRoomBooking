package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Steuert Tür, Licht und Lüftung der DIGITAL-Räume nach der Buchungslage (CLAUDE.md, Hauptszenario 8–10).
 *
 * <p>Zwei Schritte, beide auf dem Geräte-Thread ({@link DeviceTaskRunner}):
 * <ol>
 *   <li><b>Abgleich</b> setzt den Soll-Zustand: läuft eine eingecheckte Buchung, ist alles an (eine manuelle
 *   Übersteuerung von Licht oder Lüftung durch die buchende Person bleibt bestehen); sonst sind Tür und Licht sofort
 *   aus, die Lüftung
 *   nach {@code devices.ventilation-follow-up-minutes}.</li>
 *   <li><b>Senden</b> schickt nur Befehle, deren Soll-Zustand noch nicht bestätigt gesendet wurde. Scheitert ein
 *   Befehl (Fehler, Timeout), bleibt er offen und der Abgleich-Job wiederholt ihn. Weicht der vom Gerät gemeldete
 *   Zustand ab, wird das angezeigt, aber nicht erzwungen.</li>
 * </ol>
 * Jeder Datenbankzugriff läuft in einer eigenen Transaktion ({@code REQUIRES_NEW}), weil der Service auch nach
 * dem Commit einer Buchungstransaktion aufgerufen wird; Gerätebefehle laufen außerhalb jeder Transaktion.
 */
@Service
public class DeviceService {

    private static final Logger log = LoggerFactory.getLogger(DeviceService.class);
    private static final int MAX_PAGE_SIZE = 100;

    private final RoomDeviceStateRepository states;
    private final DeviceEventRepository events;
    private final RoomRepository rooms;
    private final DeviceBookingQueries bookings;
    private final RoomDeviceController controller;
    private final DeviceTaskRunner runner;
    private final DevicesProperties properties;
    private final Clock clock;
    private final TransactionTemplate tx;
    /** Geräte, deren letzter Befehl scheiterte; damit der Fehler nur einmal geloggt wird, nicht alle 30 s. */
    private final Set<RoomDeviceState.Key> failing = ConcurrentHashMap.newKeySet();
    /** Ein Abgleich aller Räume wartet oder läuft gerade auf dem Geräte-Thread. */
    private final AtomicBoolean reconcileQueued = new AtomicBoolean();

    public DeviceService(RoomDeviceStateRepository states, DeviceEventRepository events, RoomRepository rooms,
            DeviceBookingQueries bookings, RoomDeviceController controller, DeviceTaskRunner runner,
            DevicesProperties properties, Clock clock, PlatformTransactionManager transactionManager) {
        this.states = states;
        this.events = events;
        this.rooms = rooms;
        this.bookings = bookings;
        this.controller = controller;
        this.runner = runner;
        this.properties = properties;
        this.clock = clock;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    // ---------- Auslöser ----------

    /** Nach einem Check-in: alles an, frühere Übersteuerungen verfallen. Läuft asynchron. */
    public void onCheckIn(long roomId) {
        runner.submit(() -> {
            startUse(roomId);
            send(roomId);
        });
    }

    /** Nach Auschecken, Storno oder Freigabe: Soll-Zustand neu bestimmen und senden. Läuft asynchron. */
    public void onBookingChanged(long roomId) {
        runner.submit(() -> reconcileAndSend(roomId));
    }

    /** Abgleich-Job: alle Räume mit laufender Nutzung oder offenen Geräteaufgaben. Läuft asynchron. */
    public void scheduleReconcileAll() {
        // Höchstens ein Abgleich wartend oder laufend: hängt ein Adapter (Pi nicht erreichbar), wächst die
        // Warteschlange des Geräte-Threads sonst alle 30 s um einen weiteren Abgleich.
        if (!reconcileQueued.compareAndSet(false, true)) {
            log.debug("Abgleich übersprungen, der vorige wartet noch oder läuft");
            return;
        }
        try {
            runner.submit(() -> {
                try {
                    reconcileAndSendAll();
                } finally {
                    reconcileQueued.set(false);
                }
            });
        } catch (RuntimeException e) {
            reconcileQueued.set(false);
            throw e;
        }
    }

    /** Wie {@link #scheduleReconcileAll}, aber im aufrufenden Thread (Tests, Diagnose). */
    public void reconcileAndSendAll() {
        Instant now = clock.instant();
        Set<Long> roomIds = inTx(() -> {
            Set<Long> ids = new TreeSet<>(bookings.digitalRoomsInUse(now));
            ids.addAll(states.findRoomIdsNeedingAttention());
            return ids;
        });
        roomIds.forEach(this::reconcileAndSend);
    }

    void reconcileAndSend(long roomId) {
        reconcile(roomId);
        send(roomId);
        refreshReported(roomId);
    }

    // ---------- Abgleich ----------

    private void startUse(long roomId) {
        Instant now = clock.instant();
        inTx(() -> {
            if (!bookings.isDigital(roomId)) {
                return null;
            }
            Map<Device, RoomDeviceState> byDevice = load(roomId, now);
            byDevice.values().forEach(state -> state.want(true, Actor.SYSTEM, now));
            return null;
        });
    }

    private void reconcile(long roomId) {
        Instant now = clock.instant();
        inTx(() -> {
            boolean inUse = bookings.isDigital(roomId) && bookings.isInUse(roomId, now);
            if (inUse) {
                for (RoomDeviceState state : load(roomId, now).values()) {
                    boolean userChoice = isUserSwitchable(state.getDevice()) && state.getDesiredBy() == Actor.USER;
                    if (!userChoice && (!state.isDesired() || state.getOffAt() != null)) {
                        state.want(true, Actor.SYSTEM, now);
                    }
                }
                return null;
            }
            for (RoomDeviceState state : states.findByRoomIdOrderByDevice(roomId)) {
                if (state.getDevice() != Device.VENTILATION) {
                    if (state.isDesired() || state.getDesiredBy() == Actor.USER) {
                        state.want(false, Actor.SYSTEM, now);
                    }
                } else if (state.getOffAt() != null) {
                    if (!now.isBefore(state.getOffAt())) {
                        state.want(false, Actor.SYSTEM, now);
                    }
                } else if (state.isDesired()) {
                    Instant offAt = now.plus(properties.ventilationFollowUp());
                    if (now.isBefore(offAt)) {
                        state.scheduleOff(offAt, now);
                    } else {
                        state.want(false, Actor.SYSTEM, now);
                    }
                } else if (state.getDesiredBy() == Actor.USER) {
                    state.want(false, Actor.SYSTEM, now);
                }
            }
            return null;
        });
    }

    /** Zeilen aller drei Geräte des Raums; fehlende werden mit Soll-Zustand AUS angelegt. */
    private Map<Device, RoomDeviceState> load(long roomId, Instant now) {
        Map<Device, RoomDeviceState> byDevice = new EnumMap<>(Device.class);
        states.findByRoomIdOrderByDevice(roomId).forEach(state -> byDevice.put(state.getDevice(), state));
        for (Device device : Device.values()) {
            byDevice.computeIfAbsent(device, d -> states.save(new RoomDeviceState(roomId, d, now)));
        }
        return byDevice;
    }

    // ---------- Senden ----------

    private void send(long roomId) {
        List<RoomDeviceState> pending = inTx(() -> states.findPending(roomId));
        for (RoomDeviceState state : pending) {
            Device device = state.getDevice();
            boolean target = state.isDesired();
            Actor by = state.getDesiredBy();
            RoomDeviceState.Key key = new RoomDeviceState.Key(roomId, device);
            try {
                controller.apply(roomId, device, target);
            } catch (RuntimeException e) {
                if (failing.add(key)) {
                    log.warn("Gerätebefehl nicht bestätigt, wird wiederholt: Raum {} {} {}: {}", roomId, device,
                            action(device, target), e.getMessage());
                }
                continue;
            }
            if (failing.remove(key)) {
                log.info("Gerätebefehl wieder bestätigt: Raum {} {} {}", roomId, device, action(device, target));
            }
            Instant sentAt = clock.instant();
            inTx(() -> {
                states.findById(key).ifPresent(fresh -> fresh.confirm(target, sentAt));
                Room room = rooms.getReferenceById(roomId);
                events.save(new DeviceEvent(room, device, action(device, target), by, sentAt));
                return null;
            });
            // Eine Rückmeldung direkt nach dem Befehl kann noch den alten Wert zeigen (KNX: der Aktor meldet erst
            // später auf die Status-Adresse). Weicht sie ab, bleibt der Raum im Abgleich und wird neu gelesen,
            // bis sie übereinstimmt (findRoomIdsNeedingAttention).
            Boolean actual = readSafely(roomId, device);
            Instant readAt = clock.instant();
            inTx(() -> {
                states.findById(key).ifPresent(fresh -> fresh.report(actual, readAt));
                if (actual != null && actual != target) {
                    events.save(new DeviceEvent(rooms.getReferenceById(roomId), device, reportedAction(actual),
                            Actor.SYSTEM, readAt));
                }
                return null;
            });
        }
    }

    /**
     * Liest den tatsächlichen Zustand bestätigter Geräte neu. Weicht er vom gesendeten Wert ab (z. B. Taster am
     * Aktor, Stand ohne Strom), steht das in der API und einmal im Ereignislog; der Befehl wird nicht wiederholt.
     */
    private void refreshReported(long roomId) {
        List<RoomDeviceState> confirmed = inTx(() -> states.findByRoomIdOrderByDevice(roomId).stream()
                .filter(state -> !state.isPending())
                .toList());
        for (RoomDeviceState state : confirmed) {
            Device device = state.getDevice();
            Boolean actual = readSafely(roomId, device);
            if (actual == null || actual.equals(state.getReported())) {
                continue;
            }
            Instant readAt = clock.instant();
            RoomDeviceState.Key key = new RoomDeviceState.Key(roomId, device);
            inTx(() -> {
                states.findById(key).ifPresent(fresh -> fresh.report(actual, readAt));
                if (!actual.equals(state.getConfirmed())) {
                    events.save(new DeviceEvent(rooms.getReferenceById(roomId), device, reportedAction(actual),
                            Actor.SYSTEM, readAt));
                }
                return null;
            });
        }
    }

    private Boolean readSafely(long roomId, Device device) {
        try {
            return controller.readState(roomId, device).orElse(null);
        } catch (RuntimeException e) {
            log.debug("Gerätezustand nicht lesbar: Raum {} {}: {}", roomId, device, e.getMessage());
            return null;
        }
    }

    private static String reportedAction(boolean actual) {
        return "REPORTED_" + (actual ? "ON" : "OFF");
    }

    static String action(Device device, boolean on) {
        if (device == Device.DOOR) {
            return on ? "UNLOCK" : "LOCK";
        }
        return on ? "ON" : "OFF";
    }

    // ---------- API ----------

    /** Gerätezustand eines für die Person sichtbaren Raums; 404 wie in der Raumsuche. */
    public RoomDevicesResponse state(long roomId, long userId, boolean student) {
        Room room = visibleRoom(roomId, student);
        Instant now = clock.instant();
        return inTx(() -> toResponse(room, userId, now));
    }

    /**
     * Manuelle Übersteuerung von Licht (INT-101) oder Lüftung (INT-37) durch die buchende Person während ihrer
     * eingecheckten Buchung. Gilt bis zum Ende der Nutzung; danach übernimmt wieder das System (Licht sofort aus,
     * Lüftung mit Nachlauf). Die Tür lässt sich nicht von Hand schalten.
     */
    public RoomDevicesResponse override(long roomId, long userId, boolean student, Device device, boolean on) {
        if (!isUserSwitchable(device)) {
            throw new IllegalArgumentException("Nicht von Hand schaltbar: " + device);
        }
        Room room = visibleRoom(roomId, student);
        if (room.getAccessType() != AccessType.DIGITAL) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Dieser Raum hat keine Gerätesteuerung.");
        }
        String subject = device == Device.LIGHT ? "das Licht" : "die Lüftung";
        Instant now = clock.instant();
        RoomDevicesResponse response = inTx(() -> {
            Optional<Long> owner = bookings.runningCheckInOwner(roomId, now);
            if (owner.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, capitalize(subject)
                        + " lässt sich nur während einer eingecheckten Buchung steuern.");
            }
            if (!owner.get().equals(userId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Nur die eingecheckte buchende Person kann " + subject + " steuern.");
            }
            load(roomId, now).get(device).want(on, Actor.USER, now);
            states.flush();
            return toResponse(room, userId, now);
        });
        runner.submit(() -> send(roomId));
        return response;
    }

    /** Licht und Lüftung schaltet die eingecheckte buchende Person auch selbst, die Tür nur das System. */
    static boolean isUserSwitchable(Device device) {
        return device == Device.LIGHT || device == Device.VENTILATION;
    }

    private static String capitalize(String text) {
        return Character.toUpperCase(text.charAt(0)) + text.substring(1);
    }

    /** Ereignislog für den Admin, neueste zuerst. */
    public DeviceEventPageResponse events(Long roomId, int page, int size) {
        if (page < 0) {
            throw new InvalidFieldException("page", "page darf nicht negativ sein.");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidFieldException("size",
                    "size muss zwischen 1 und " + MAX_PAGE_SIZE + " liegen.");
        }
        PageRequest request = PageRequest.of(page, size, Sort.by(Sort.Order.desc("at"), Sort.Order.desc("id")));
        Page<DeviceEvent> result = inTx(() -> roomId == null ? events.findAllBy(request)
                : events.findByRoom_Id(roomId, request));
        return new DeviceEventPageResponse(result.getContent().stream().map(DeviceEventResponse::of).toList(),
                page, size, result.getTotalElements(), result.getTotalPages());
    }

    private Room visibleRoom(long roomId, boolean student) {
        return rooms.findActiveById(roomId)
                .filter(room -> !student || room.isStudentBookable())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Raum " + roomId + " existiert nicht."));
    }

    private RoomDevicesResponse toResponse(Room room, long userId, Instant now) {
        boolean controlled = room.getAccessType() == AccessType.DIGITAL;
        Map<Device, RoomDeviceState> byDevice = new EnumMap<>(Device.class);
        if (controlled) {
            states.findByRoomIdOrderByDevice(room.getId()).forEach(state -> byDevice.put(state.getDevice(), state));
        }
        List<DeviceStateResponse> devices = controlled
                ? Arrays.stream(Device.values())
                        .map(device -> DeviceStateResponse.of(device, byDevice.get(device)))
                        .toList()
                : List.of();
        boolean overridable = controlled
                && bookings.runningCheckInOwner(room.getId(), now).filter(owner -> owner == userId).isPresent();
        return new RoomDevicesResponse(room.getId(), controlled, overridable, overridable, devices);
    }

    private <T> T inTx(Supplier<T> work) {
        return tx.execute(status -> work.get());
    }
}
