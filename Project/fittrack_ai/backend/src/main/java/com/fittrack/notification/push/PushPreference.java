package com.fittrack.notification.push;

import jakarta.persistence.*;
import lombok.*;

/** Categories the user muted. No row means every category is on. */
@Entity
@Table(name = "push_preferences")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PushPreference {
    @Id
    @Column(name = "user_id")
    private String userId;

    /** Comma-separated {@link PushCategory} names. */
    @Column(nullable = false, length = 200)
    private String mutedCategories;
}
