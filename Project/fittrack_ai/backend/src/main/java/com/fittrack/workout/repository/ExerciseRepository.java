package com.fittrack.workout.repository;

import com.fittrack.workout.entity.Exercise;
import com.fittrack.workout.entity.ExercisePreferenceLevel;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ExerciseRepository extends JpaRepository<Exercise, String>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<Exercise> {
    @Query("""
            select e from Exercise e
            where e.seedKey in :keys and e.active = true and e.approvalStatus = 'APPROVED'
              and not exists (select p.id from ExercisePreference p
                              where p.user = :user and p.exercise = e and p.preference = :excluded)
            """)
    List<Exercise> findForTemplates(@Param("keys") java.util.Set<String> keys, @Param("user") User user,
                                    @Param("excluded") ExercisePreferenceLevel excluded);

    @Query("select distinct e.muscleGroup from Exercise e where e.active = true and e.approvalStatus = 'APPROVED' and e.muscleGroup is not null order by e.muscleGroup")
    List<String> muscleGroups();
    @Query("select distinct e.equipment from Exercise e where e.active = true and e.approvalStatus = 'APPROVED' and e.equipment is not null order by e.equipment")
    List<String> equipment();
    @EntityGraph(attributePaths = "submittedBy")
    List<Exercise> findByActiveTrueAndNameContainingIgnoreCaseOrderByNameAsc(String keyword);

    @EntityGraph(attributePaths = "submittedBy")
    List<Exercise> findByActiveTrueOrderByNameAsc();

    @EntityGraph(attributePaths = "submittedBy")
    List<Exercise> findByNameContainingIgnoreCaseOrderByNameAsc(String keyword);

    @EntityGraph(attributePaths = "submittedBy")
    List<Exercise> findAllByOrderByNameAsc();

    @EntityGraph(attributePaths = "submittedBy")
    List<Exercise> findBySubmittedByOrderByCreatedAtDesc(User submittedBy);

    @Query("""
            select exercise from Exercise exercise
            where (:includeInactive = true or exercise.active = true)
              and (:keyword = '' or lower(exercise.name) like lower(concat('%', :keyword, '%')))
            order by exercise.name asc
            """)
    Page<Exercise> searchPage(
            @Param("keyword") String keyword,
            @Param("includeInactive") boolean includeInactive,
            Pageable pageable
    );

    /** The author is part of every catalog row, so it is loaded with the page. */
    @Override
    @EntityGraph(attributePaths = "submittedBy")
    Page<Exercise> findAll(org.springframework.data.jpa.domain.Specification<Exercise> specification, Pageable pageable);

    /** Reads all the exercises of a workout or plan in one query. */
    default java.util.Map<String, Exercise> findMapById(java.util.Collection<String> ids) {
        return findAllById(new java.util.LinkedHashSet<>(ids)).stream()
                .collect(java.util.stream.Collectors.toMap(Exercise::getId, exercise -> exercise));
    }
}
