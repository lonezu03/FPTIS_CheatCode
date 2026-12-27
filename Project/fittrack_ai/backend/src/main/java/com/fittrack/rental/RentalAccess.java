package com.fittrack.rental;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.rental.RentalDtos.PropertyView;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Set;

@Component
@RequiredArgsConstructor
class RentalAccess {
    static final Set<String> PERMISSIONS = Set.of("rooms", "contracts", "readings", "invoices", "payments", "notifications");
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final RentalPropertyRepository properties;
    private final RentalStaffRepository staff;
    private final RentalTenantRepository tenants;
    private final UserRepository users;

    record Scope(RentalProperty property, String role, Set<String> permissions, RentalTenant tenant) {
        boolean owner() { return "OWNER".equals(role); }
        boolean renter() { return tenant != null; }
        boolean can(String action) { return permissions.contains(action); }
        void require(String action) {
            if (!can(action)) throw denied();
        }
        void requireOwner() {
            if (!owner()) throw denied();
        }
        PropertyView view() {
            return new PropertyView(property.id, property.name, property.address, role, permissions, property.version);
        }
    }

    static Set<String> grants(RentalStaff member) {
        return Set.of(member.permissions.split(","));
    }

    static Scope owner(RentalProperty property) {
        return new Scope(property, "OWNER", PERMISSIONS, null);
    }

    static Scope employee(RentalProperty property, RentalStaff member) {
        return new Scope(property, "STAFF", grants(member), null);
    }

    // The system admin role bypasses the module switch only. Property membership is always checked.
    Scope forProperty(User actor, String id, boolean write) {
        requireEnabled(actor);
        RentalProperty property = (write ? properties.lock(id) : properties.findById(id)).orElseThrow(RentalAccess::missing);
        if (property.ownerId.equals(actor.getId())) return owner(property);
        var grant = staff.findByPropertyIdAndUserId(id, actor.getId());
        if (grant.isPresent()) return employee(property, grant.get());
        RentalTenant tenant = tenants.findByPropertyIdAndUserId(id, actor.getId()).orElseThrow(RentalAccess::missing);
        return new Scope(property, "TENANT", Set.of(), tenant);
    }

    Scope write(User actor, String id, String permission) {
        Scope scope = forProperty(actor, id, true);
        scope.require(permission);
        return scope;
    }

    RentalProperty manage(User actor, String id) {
        Scope scope = forProperty(actor, id, true);
        scope.requireOwner();
        return scope.property();
    }

    void validateLink(RentalProperty property, String userId) {
        if (property.ownerId.equals(userId)) throw new IllegalArgumentException("Chủ trọ đã có quyền trên khu này");
        if (users.findById(userId).filter(RentalAccess::enabled).isEmpty()) {
            throw new IllegalArgumentException("Kiểm tra mã tài khoản và quyền Quản lý nhà trọ của người nhận");
        }
    }

    private static boolean enabled(User user) {
        return Boolean.TRUE.equals(user.getActive()) && user.getDeletedAt() == null
                && (Boolean.TRUE.equals(user.getRentalEnabled()) || "ADMIN".equalsIgnoreCase(user.getRole()));
    }

    static void requireEnabled(User actor) {
        if (actor == null || !enabled(actor)) throw denied();
    }

    static AccessDeniedException denied() { return new AccessDeniedException("Bạn không có quyền thực hiện thao tác này"); }
    static ResourceNotFoundException missing() { return new ResourceNotFoundException("Không tìm thấy dữ liệu nhà trọ"); }
    static LocalDate today() { return LocalDate.now(ZONE); }
    static LocalDateTime now() { return LocalDateTime.now(ZONE); }
    static String clean(String value) { return value == null || value.isBlank() ? null : value.strip(); }

    static YearMonth month(String value) {
        try {
            if (value != null && value.length() == 7) {
                YearMonth result = YearMonth.parse(value);
                if (result.getYear() >= 1 && result.getYear() <= 9999) return result;
            }
        } catch (DateTimeParseException ignored) {
            // Return the same localised validation error for all invalid dates.
        }
        throw new IllegalArgumentException("Kỳ thu phải có dạng năm-tháng, ví dụ 2026-12");
    }
}
