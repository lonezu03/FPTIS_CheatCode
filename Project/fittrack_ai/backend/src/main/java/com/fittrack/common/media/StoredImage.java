package com.fittrack.common.media;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/** Content-addressed catalog image. The id is the reference kept by the food, exercise or dish. */
@Entity
@Table(name = "stored_images")
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class StoredImage {

    @Id
    @Column(length = 80)
    private String id;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String dataUri;

    @Column(nullable = false)
    private LocalDateTime createdAt;
}
