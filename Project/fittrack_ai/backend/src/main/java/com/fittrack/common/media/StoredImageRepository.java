package com.fittrack.common.media;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Each lookup returns the catalog reference together with its content in a single round trip. */
public interface StoredImageRepository extends JpaRepository<StoredImage, String> {

    @Query("""
            select e.imageUrl as reference, s.dataUri as dataUri
            from Exercise e left join StoredImage s on s.id = e.imageUrl where e.id = :id
            """)
    Optional<ImageRow> findExerciseImage(@Param("id") String id);

    @Query("""
            select f.imageUrl as reference, s.dataUri as dataUri
            from Food f left join StoredImage s on s.id = f.imageUrl where f.id = :id
            """)
    Optional<ImageRow> findFoodImage(@Param("id") String id);

    @Query("""
            select i.imageUrl as reference, s.dataUri as dataUri
            from LunchMenuItem i left join StoredImage s on s.id = i.imageUrl where i.id = :id
            """)
    Optional<ImageRow> findLunchItemImage(@Param("id") String id);

    interface ImageRow {
        String getReference();

        String getDataUri();
    }
}
