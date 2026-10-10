package at.mci.meetingroombooking.facility;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TagRepository extends JpaRepository<Tag, Long> {

    List<Tag> findAllByOrderByNameAsc();

    /** Namen sind ohne Rücksicht auf Groß-/Kleinschreibung eindeutig (Index {@code uq_tag_name}). */
    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);
}
