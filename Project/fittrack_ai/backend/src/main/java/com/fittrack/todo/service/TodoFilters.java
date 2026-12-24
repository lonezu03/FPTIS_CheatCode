package com.fittrack.todo.service;

import com.fittrack.todo.entity.Todo;
import com.fittrack.user.entity.User;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.springframework.data.jpa.domain.Specification;
import java.time.LocalDateTime;
import java.text.Normalizer;
import java.util.Locale;

/** Owner-scoped planner filters, shared by paged results and counters. */
public final class TodoFilters {
    private static final int MAX_SEARCH_LENGTH = 100;
    private static final String ACCENTED;
    private static final String PLAIN;

    static {
        var accented = new StringBuilder("đĐ");
        var plain = new StringBuilder("dD");
        // Every precomposed Latin letter used by Vietnamese lives in these two blocks.
        for (int[] block : new int[][]{{0x00C0, 0x01B0}, {0x1EA0, 0x1EF9}}) {
            for (int code = block[0]; code <= block[1]; code++) {
                String letter = String.valueOf((char) code);
                String base = stripMarks(letter);
                if (base.length() == 1 && !base.equals(letter)) {
                    accented.append(letter);
                    plain.append(base);
                }
            }
        }
        ACCENTED = accented.toString();
        PLAIN = plain.toString();
    }

    private TodoFilters() {}

    private static String stripMarks(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
    }

    /** "  Báo  CÁO " and "bao cao" search for the same thing. */
    static String normalize(String search) {
        if (search == null) return "";
        String text = stripMarks(search).replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT).strip().replaceAll("\\s+", " ");
        return text.length() > MAX_SEARCH_LENGTH ? text.substring(0, MAX_SEARCH_LENGTH) : text;
    }

    private static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    public static Specification<Todo> matching(User user, String view, String category,
                                               Todo.TodoStatus status, LocalDateTime now) {
        return matching(user, view, category, status, null, now);
    }

    public static Specification<Todo> matching(User user, String view, String category,
                                               Todo.TodoStatus status, String search, LocalDateTime now) {
        String keyword = normalize(search);
        return (root, query, cb) -> {
            var predicates = new java.util.ArrayList<Predicate>();
            predicates.add(cb.equal(root.get("user"), user));
            if (category != null && !category.isBlank()) {
                predicates.add(cb.equal(root.get("category"), Todo.TodoCategory.valueOf(category.toUpperCase(Locale.ROOT))));
            }
            if (status != null) predicates.add(cb.equal(root.get("status"), status));
            if (!keyword.isEmpty()) {
                // translate() exists in PostgreSQL and H2, so no database extension is needed to ignore accents.
                var title = cb.function("translate", String.class, root.get("title"),
                        cb.literal(ACCENTED), cb.literal(PLAIN));
                predicates.add(cb.like(cb.lower(title), "%" + escapeLike(keyword) + "%", '\\'));
            }
            predicates.add(inView(view, root, cb, now));
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    static Predicate inView(String view, Root<Todo> root, CriteriaBuilder cb, LocalDateTime now) {
        var active = root.get("status").in(Todo.TodoStatus.OPEN, Todo.TodoStatus.IN_PROGRESS);
        var date = cb.<LocalDateTime>coalesce(root.get("startAt"), root.get("dueAt"));
        var day = now.toLocalDate().atStartOfDay();
        var tomorrow = day.plusDays(1);
        return switch (view == null ? "ALL" : view.toUpperCase(Locale.ROOT)) {
            case "TODAY" -> cb.or(
                    cb.and(cb.greaterThanOrEqualTo(date, day), cb.lessThan(date, tomorrow)),
                    cb.and(active, cb.lessThan(date, day)),
                    cb.and(cb.equal(root.get("status"), Todo.TodoStatus.DONE),
                            cb.greaterThanOrEqualTo(root.get("completedAt"), day),
                            cb.lessThan(root.get("completedAt"), tomorrow)));
            case "ACTIVE" -> active;
            case "OVERDUE" -> cb.and(active, cb.lessThan(root.get("dueAt"), now));
            case "UPCOMING" -> cb.and(active, cb.greaterThanOrEqualTo(date, tomorrow));
            case "ALL" -> cb.conjunction();
            default -> throw new IllegalArgumentException("Chế độ xem công việc không hợp lệ");
        };
    }
}
