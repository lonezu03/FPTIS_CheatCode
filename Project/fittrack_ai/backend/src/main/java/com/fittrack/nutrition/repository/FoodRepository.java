package com.fittrack.nutrition.repository;

import com.fittrack.nutrition.entity.Food;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface FoodRepository extends JpaRepository<Food, String>, org.springframework.data.jpa.repository.JpaSpecificationExecutor<Food> {
    Optional<Food> findFirstByBarcodeAndActiveTrueAndApprovalStatus(String barcode, String approvalStatus);
    @EntityGraph(attributePaths = "submittedBy")
    List<Food> findByActiveTrueAndNameContainingIgnoreCaseOrderByNameAsc(String keyword);

    @EntityGraph(attributePaths = "submittedBy")
    List<Food> findByActiveTrueOrderByNameAsc();

    @EntityGraph(attributePaths = "submittedBy")
    List<Food> findByNameContainingIgnoreCaseOrderByNameAsc(String keyword);

    @EntityGraph(attributePaths = "submittedBy")
    List<Food> findAllByOrderByNameAsc();

    @EntityGraph(attributePaths = "submittedBy")
    List<Food> findBySubmittedByOrderByCreatedAtDesc(User submittedBy);

    @Query("""
            select food from Food food
            where (:includeInactive = true or food.active = true)
              and (:keyword = '' or lower(food.name) like lower(concat('%', :keyword, '%')))
            order by food.name asc
            """)
    Page<Food> searchPage(
            @Param("keyword") String keyword,
            @Param("includeInactive") boolean includeInactive,
            Pageable pageable
    );

    /** The author is part of every catalog row, so it is loaded with the page. */
    @Override
    @EntityGraph(attributePaths = "submittedBy")
    Page<Food> findAll(org.springframework.data.jpa.domain.Specification<Food> specification, Pageable pageable);
}
