package com.fittrack.lunch.repository;

import com.fittrack.lunch.entity.*;
import com.fittrack.user.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LunchOrderRepository extends JpaRepository<LunchOrder, String> {

    /** Portions the user eats or ordered for someone else, in the given menus. */
    @EntityGraph(attributePaths = {"beneficiary", "payer", "orderedBy"})
    @Query("""
            select lunchOrder
            from LunchOrder lunchOrder
            where lunchOrder.menu in :menus
              and lunchOrder.status = com.fittrack.lunch.entity.LunchOrderStatus.ACTIVE
              and (lunchOrder.beneficiary = :user or lunchOrder.orderedBy = :user)
            order by lunchOrder.createdAt asc
            """)
    List<LunchOrder> findActiveForUser(@Param("menus") Collection<LunchMenu> menus, @Param("user") User user);

    /** One row per menu that has at least one order, cancelled ones included. */
    @Query("""
            select lunchOrder.menu.id as menuId, count(lunchOrder) as total,
                   sum(case when lunchOrder.status = com.fittrack.lunch.entity.LunchOrderStatus.ACTIVE then 1 else 0 end) as active,
                   sum(case when lunchOrder.status = com.fittrack.lunch.entity.LunchOrderStatus.ACTIVE
                             and lunchOrder.paymentStatus = com.fittrack.lunch.entity.LunchPaymentStatus.UNPAID then 1 else 0 end) as unpaid
            from LunchOrder lunchOrder
            where lunchOrder.menu in :menus
            group by lunchOrder.menu.id
            """)
    List<MenuOrderCount> countByMenus(@Param("menus") Collection<LunchMenu> menus);

    interface MenuOrderCount {
        String getMenuId();
        long getTotal();
        long getActive();
        long getUnpaid();
    }

    @Query("""
            select lunchOrder.beneficiary.id as userId, count(lunchOrder) as orders
            from LunchOrder lunchOrder
            where lunchOrder.status = com.fittrack.lunch.entity.LunchOrderStatus.ACTIVE
              and lunchOrder.paymentStatus = com.fittrack.lunch.entity.LunchPaymentStatus.UNPAID
            group by lunchOrder.beneficiary.id
            """)
    List<MemberUnpaidCount> countUnpaidByMember();

    interface MemberUnpaidCount {
        String getUserId();
        long getOrders();
    }

    boolean existsByMenu(LunchMenu menu);

    @EntityGraph(attributePaths = {"beneficiary", "payer", "orderedBy"})
    List<LunchOrder> findByMenuAndStatusOrderByCreatedAtAsc(
            LunchMenu menu,
            LunchOrderStatus status
    );

    List<LunchOrder> findByOrderedByAndBatchRequestIdOrderByCreatedAtAsc(
            User orderedBy,
            String batchRequestId
    );

    List<LunchOrder> findDistinctByItems_MenuItemAndStatus(
            LunchMenuItem menuItem,
            LunchOrderStatus status
    );

    @Query("""
            select lunchOrder
            from LunchOrder lunchOrder
            where lunchOrder.beneficiary = :user
               or lunchOrder.orderedBy = :user
            order by lunchOrder.menu.menuDate desc, lunchOrder.createdAt desc
            """)
    List<LunchOrder> findHistoryForUser(@Param("user") User user);

    @Query("""
            select lunchOrder
            from LunchOrder lunchOrder
            where lunchOrder.beneficiary = :user
               or lunchOrder.orderedBy = :user
            order by lunchOrder.menu.menuDate desc, lunchOrder.createdAt desc
            """)
    Page<LunchOrder> findHistoryForUser(
            @Param("user") User user,
            Pageable pageable
    );

    boolean existsByBeneficiaryAndStatusAndPaymentStatusAndMenu_MenuDateBefore(
            User beneficiary,
            LunchOrderStatus status,
            LunchPaymentStatus paymentStatus,
            LocalDate menuDate
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select lunchOrder from LunchOrder lunchOrder where lunchOrder.id = :id")
    Optional<LunchOrder> findByIdForUpdate(@Param("id") String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select lunchOrder
            from LunchOrder lunchOrder
            where lunchOrder.menu = :menu
              and lunchOrder.status = :status
            order by lunchOrder.createdAt asc
            """)
    List<LunchOrder> findByMenuAndStatusForUpdate(
            @Param("menu") LunchMenu menu,
            @Param("status") LunchOrderStatus status
    );
}
