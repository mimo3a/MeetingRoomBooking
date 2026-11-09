package at.mci.meetingroombooking.identity;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    /**
     * Sperrt die Zeile des Nutzers bis zum Ende der Transaktion ({@code SELECT … FOR UPDATE}), damit
     * gleichzeitige Buchungen derselben Person das parallele Limit nacheinander prüfen.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdForUpdate(@Param("id") Long id);

    /**
     * IDs aller aktiven Admins, gesperrt bis zum Ende der Transaktion und immer in derselben Reihenfolge (INT-14).
     * Wer einem Admin die Rolle nimmt oder ihn deaktiviert, zählt danach; zwei Admins, die sich gleichzeitig
     * gegenseitig die Rolle nehmen, warten so aufeinander, statt beide durchzukommen (dann gäbe es keinen mehr).
     */
    @Query(value = "SELECT id FROM app_user WHERE role = 'ADMIN' AND active ORDER BY id FOR UPDATE",
            nativeQuery = true)
    List<Long> lockActiveAdminIds();
}
