package com.fittrack.rental;

import com.fittrack.common.exception.ConflictException;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

// Internal entities. API responses are projections assembled after property and role checks.
@MappedSuperclass
abstract class RentalRow {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    String id;
    @Version long version;

    void checkVersion(Long expected) {
        if (id != null && (expected == null || version != expected)) {
            throw new ConflictException("Dữ liệu đã thay đổi. Hãy tải lại trước khi sửa.");
        }
    }
}

@Entity @Table(name = "rental_properties")
class RentalProperty extends RentalRow {
    @Column(nullable = false) String ownerId;
    @Column(nullable = false, length = 120) String name;
    @Column(length = 300) String address;
    @Column(length = 120) String bankName;
    @Column(length = 60) String accountNumber;
    @Column(length = 120) String accountName;
    @Column(length = 500) String qrUrl;
}

@MappedSuperclass
abstract class RentalChild extends RentalRow {
    @Column(nullable = false, updatable = false) String propertyId;
}


@Entity @Table(name = "rental_staff", uniqueConstraints = @UniqueConstraint(columnNames = {"property_id", "user_id"}))
class RentalStaff extends RentalChild {
    @Column(nullable = false) String userId;
    @Column(nullable = false, length = 120) String permissions;
}

@Entity @Table(name = "rental_rooms", uniqueConstraints = @UniqueConstraint(columnNames = {"property_id", "name"}))
class RentalRoom extends RentalChild {
    @Column(nullable = false, length = 80) String name;
    @Column(nullable = false) long rent;
    @Column(nullable = false) boolean maintenance;
    @Column(length = 500) String note;
}

@Entity @Table(name = "rental_tenants", uniqueConstraints = @UniqueConstraint(columnNames = {"property_id", "user_id"}))
class RentalTenant extends RentalChild {
    String userId;
    @Column(nullable = false, length = 120) String name;
    @Column(length = 32) String phone;
    @Column(length = 500) String note;
}

@Entity @Table(name = "rental_contracts")
class RentalContract extends RentalChild {
    @Column(nullable = false) String roomId;
    @Column(nullable = false) String tenantId;
    @Column(nullable = false) LocalDate startDate;
    LocalDate endDate;
    @Column(nullable = false) long rent;
    @Column(nullable = false) long deposit;
    @Column(length = 500) String note;

    boolean overlaps(LocalDate from, LocalDate through) {
        return (through == null || !startDate.isAfter(through)) && (endDate == null || !endDate.isBefore(from));
    }
}

@Entity @Table(name = "rental_readings", uniqueConstraints = @UniqueConstraint(columnNames = {"room_id", "period"}))
class RentalReading extends RentalChild {
    @Column(nullable = false) String roomId;
    @Column(nullable = false, length = 7) String period;
    @Column(nullable = false, precision = 13, scale = 3) BigDecimal electricPrevious;
    @Column(nullable = false, precision = 13, scale = 3) BigDecimal electricCurrent;
    @Column(nullable = false) long electricRate;
    @Column(nullable = false, precision = 13, scale = 3) BigDecimal waterPrevious;
    @Column(nullable = false, precision = 13, scale = 3) BigDecimal waterCurrent;
    @Column(nullable = false) long waterRate;
}

@Entity @Table(name = "rental_invoices", uniqueConstraints = @UniqueConstraint(columnNames = {"room_id", "period"}))
class RentalInvoice extends RentalChild {
    @Column(nullable = false) String roomId;
    @Column(nullable = false) String contractId;
    @Column(nullable = false, unique = true) String readingId;
    @Column(nullable = false, length = 7) String period;
    LocalDate dueDate;
    @Column(nullable = false) long rent;
    @Column(nullable = false) long electricAmount;
    @Column(nullable = false) long waterAmount;
    @Column(nullable = false) long serviceAmount;
    @Column(nullable = false) long discount;
    @Column(nullable = false) long total;
    @Column(length = 500) String note;
}

@Entity @Table(name = "rental_payments", uniqueConstraints = @UniqueConstraint(columnNames = {"created_by", "operation_id"}))
class RentalPayment extends RentalChild {
    @Column(nullable = false) String invoiceId;
    @Column(nullable = false) String createdBy;
    @Column(nullable = false, length = 80) String operationId;
    @Column(nullable = false) long amount;
    @Column(nullable = false) LocalDate paidAt;
    @Column(nullable = false, length = 20) String method;
    @Column(length = 20) String component;
    @Column(length = 500) String note;
    @Column(nullable = false, length = 20) String status;
    @Column(nullable = false) LocalDateTime createdAt;
    String reviewedBy;
    LocalDateTime reviewedAt;
    @Column(length = 500) String reason;

    boolean posted() {
        return "RECORDED".equals(status) || "APPROVED".equals(status);
    }
}

@Entity @Table(name = "rental_notices")
class RentalNotice extends RentalChild {
    @Column(nullable = false) String recipientId;
    @Column(nullable = false, length = 160) String title;
    @Column(nullable = false, length = 1000) String message;
    @Column(nullable = false) LocalDateTime createdAt;
    LocalDateTime readAt;
}
