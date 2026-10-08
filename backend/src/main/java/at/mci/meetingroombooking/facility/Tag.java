package at.mci.meetingroombooking.facility;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Ausstattungsmerkmal; Kernset vordefiniert (Beamer, Whiteboard, Videokonferenz), Admin erweitert. */
@Entity
@Table(name = "tag")
public class Tag {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false)
    private boolean predefined;

    protected Tag() {
    }

    public Tag(String name, boolean predefined) {
        this.name = name;
        this.predefined = predefined;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public boolean isPredefined() {
        return predefined;
    }
}
