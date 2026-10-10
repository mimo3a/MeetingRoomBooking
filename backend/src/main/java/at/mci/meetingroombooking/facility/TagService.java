package at.mci.meetingroombooking.facility;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Tags: Kernset ({@code predefined=true}, nicht löschbar) und vom Admin angelegte Tags.
 * Beim Löschen entfernt die Datenbank die Zuordnungen zu Räumen ({@code room_tag} ON DELETE CASCADE).
 */
@Service
public class TagService {

    private final TagRepository tags;

    public TagService(TagRepository tags) {
        this.tags = tags;
    }

    @Transactional(readOnly = true)
    public List<TagResponse> list() {
        return tags.findAllByOrderByNameAsc().stream().map(TagResponse::of).toList();
    }

    @Transactional(readOnly = true)
    public TagResponse get(Long id) {
        return TagResponse.of(load(id));
    }

    @Transactional
    public TagResponse create(TagRequest request) {
        String name = request.name().trim();
        if (tags.existsByNameIgnoreCase(name)) {
            throw nameTaken(name);
        }
        return TagResponse.of(tags.save(new Tag(name, false)));
    }

    @Transactional
    public TagResponse update(Long id, TagRequest request) {
        Tag tag = load(id);
        String name = request.name().trim();
        if (tags.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw nameTaken(name);
        }
        tag.setName(name);
        return TagResponse.of(tag);
    }

    @Transactional
    public void delete(Long id) {
        Tag tag = load(id);
        if (tag.isPredefined()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Der Tag „" + tag.getName() + "“ gehört zum Kernset und kann nicht gelöscht werden.");
        }
        tags.delete(tag);
    }

    private Tag load(Long id) {
        return tags.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Tag " + id + " existiert nicht."));
    }

    private static ResponseStatusException nameTaken(String name) {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Ein Tag „" + name + "“ existiert bereits.");
    }
}
