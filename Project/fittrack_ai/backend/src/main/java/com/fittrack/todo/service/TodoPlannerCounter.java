package com.fittrack.todo.service;

import com.fittrack.todo.entity.Todo;
import com.fittrack.todo.service.TodoService.PlannerCounts;
import com.fittrack.user.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

/** Every planner counter in one statement: the database is a network round trip away. */
@Repository
@RequiredArgsConstructor
class TodoPlannerCounter {

    private final EntityManager entityManager;

    PlannerCounts count(User user, String category, Todo.TodoStatus status, String search, LocalDateTime now) {
        var cb = entityManager.getCriteriaBuilder();
        var query = cb.createTupleQuery();
        var root = query.from(Todo.class);
        Predicate chosenStatus = status == null ? cb.conjunction() : cb.equal(root.get("status"), status);
        java.util.function.Function<Predicate, Expression<Long>> total = condition ->
                cb.coalesce(cb.sum(cb.<Long>selectCase().when(condition, 1L).otherwise(0L)), 0L);
        query.multiselect(
                total.apply(cb.and(chosenStatus, TodoFilters.inView("TODAY", root, cb, now))),
                total.apply(cb.and(chosenStatus, TodoFilters.inView("OVERDUE", root, cb, now))),
                total.apply(cb.and(chosenStatus, TodoFilters.inView("UPCOMING", root, cb, now))),
                total.apply(cb.equal(root.get("status"), Todo.TodoStatus.DONE)),
                total.apply(chosenStatus));
        // "Done" ignores the chosen status, so the status is applied per counter and not in the where clause.
        query.where(TodoFilters.matching(user, "ALL", category, null, search, now).toPredicate(root, query, cb));
        var row = entityManager.createQuery(query).getSingleResult();
        return new PlannerCounts(row.get(0, Long.class), row.get(1, Long.class), row.get(2, Long.class),
                row.get(3, Long.class), row.get(4, Long.class));
    }
}
