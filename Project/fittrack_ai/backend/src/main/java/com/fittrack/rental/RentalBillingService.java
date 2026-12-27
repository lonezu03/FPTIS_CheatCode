package com.fittrack.rental;

import com.fittrack.common.exception.ConflictException;
import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;

import static com.fittrack.rental.RentalAccess.*;
import static java.util.function.Function.identity;

@Service
@Transactional
@RequiredArgsConstructor
class RentalBillingService {
    private final RentalAccess access;
    private final RentalRoomRepository rooms;
    private final RentalContractRepository contracts;
    private final RentalTenantRepository tenants;
    private final RentalReadingRepository readings;
    private final RentalInvoiceRepository invoices;
    private final RentalPaymentRepository payments;
    private final RentalNoticeService notices;

    // The client echoes this snapshot identifier from the invoice preview. The server
    // still loads every value itself under the property lock and calculates the amounts.
    static String revision(RentalContract lease, long tenantVersion, long roomVersion, String meterId, long meterVersion) {
        return lease.id + ":" + lease.version + ":" + tenantVersion + ":" + roomVersion + ":" + meterId + ":" + meterVersion;
    }

    Count issue(User actor, String propertyId, InvoiceInput input) {
        access.write(actor, propertyId, "invoices");
        var period = month(input.month());
        var roomVersions = rooms.findByPropertyIdOrderByName(propertyId).stream()
                .collect(Collectors.toMap(r -> r.id, r -> r.version));
        var leases = contracts.findByPropertyIdOrderByStartDateDesc(propertyId).stream()
                .collect(Collectors.toMap(c -> c.id, identity()));
        var customers = tenants.findByPropertyIdOrderByName(propertyId).stream()
                .collect(Collectors.toMap(t -> t.id, identity()));
        var meters = readings.findByPropertyIdAndPeriodIn(propertyId, List.of(input.month())).stream()
                .collect(Collectors.toMap(r -> r.roomId, identity()));
        var issuedRooms = invoices.findByPropertyIdAndPeriod(propertyId, input.month()).stream()
                .map(i -> i.roomId).collect(Collectors.toSet());
        for (var choice : input.choices()) {
            var lease = leases.get(choice.contractId());
            if (lease == null) throw missing();
            if (!lease.overlaps(period.atDay(1), period.atEndOfMonth())) {
                throw new IllegalArgumentException("Kỳ thu nằm ngoài thời gian hợp đồng");
            }
            if (!issuedRooms.add(lease.roomId)) throw new ConflictException("Mỗi phòng chỉ được lập một hóa đơn trong kỳ");
            var reading = meters.get(lease.roomId);
            if (reading == null) throw new IllegalArgumentException("Cần nhập chỉ số điện nước trước khi lập hóa đơn");
            String expected = revision(lease, customers.get(lease.tenantId).version, roomVersions.get(lease.roomId),
                    reading.id, reading.version);
            if (!expected.equals(choice.revision())) {
                throw new ConflictException("Thông tin phòng, khách thuê, hợp đồng hoặc điện nước đã đổi. Hãy tải lại và xem lại hóa đơn.");
            }
            var invoice = new RentalInvoice();
            invoice.propertyId = propertyId;
            invoice.contractId = lease.id;
            invoice.roomId = lease.roomId;
            invoice.readingId = reading.id;
            invoice.period = input.month();
            invoice.dueDate = input.dueDate();
            invoice.rent = lease.rent;
            invoice.electricAmount = usageCost(reading.electricPrevious, reading.electricCurrent, reading.electricRate);
            invoice.waterAmount = usageCost(reading.waterPrevious, reading.waterCurrent, reading.waterRate);
            invoice.serviceAmount = input.serviceAmount();
            invoice.discount = input.discount();
            invoice.total = invoice.rent + invoice.electricAmount + invoice.waterAmount + invoice.serviceAmount - invoice.discount;
            if (invoice.total < 0) throw new IllegalArgumentException("Giảm trừ vượt tổng tiền hóa đơn");
            if (invoice.total > 9_007_199_254_740_991L) throw new IllegalArgumentException("Tổng tiền vượt giới hạn");
            invoice.note = clean(input.note());
            invoices.save(invoice);
            notices.send(propertyId, customers.get(lease.tenantId).userId, "Hóa đơn mới",
                    "Đã phát hành hóa đơn kỳ " + invoice.period + ". Mở mục Thu tiền để xem chi tiết.");
        }
        return new Count(input.choices().size());
    }

    private long usageCost(BigDecimal start, BigDecimal end, long rate) {
        BigDecimal amount = end.subtract(start).multiply(BigDecimal.valueOf(rate)).setScale(0, RoundingMode.HALF_UP);
        if (amount.compareTo(BigDecimal.valueOf(9_007_199_254_740_991L)) > 0) {
            throw new IllegalArgumentException("Tiền điện nước vượt giới hạn, hãy kiểm tra đơn giá và chỉ số");
        }
        return amount.longValueExact();
    }

    void deleteInvoice(User actor, String propertyId, String id) {
        access.write(actor, propertyId, "invoices");
        var invoice = invoices.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (payments.existsByInvoiceId(id)) throw new ConflictException("Hóa đơn đã có khoản thu hoặc yêu cầu thanh toán");
        invoices.delete(invoice);
    }

    Saved pay(User actor, String propertyId, String invoiceId, PaymentInput input) {
        var scope = access.forProperty(actor, propertyId, true);
        if (!scope.renter()) scope.require("payments");
        String expectedIntent = scope.renter() ? "REPORT_TRANSFER" : "RECORD_RECEIPT";
        if (!expectedIntent.equals(input.intent())) {
            throw new ConflictException("Vai trò nhận hoặc báo tiền đã thay đổi. Hãy mở lại hóa đơn.");
        }
        var invoice = invoices.findByPropertyIdAndId(propertyId, invoiceId).orElseThrow(RentalAccess::missing);
        var contract = contracts.findByPropertyIdAndId(propertyId, invoice.contractId).orElseThrow(RentalAccess::missing);
        if (scope.renter()) {
            if (!scope.tenant().id.equals(contract.tenantId)) throw missing();
            if (!"BANK_TRANSFER".equals(input.method())) throw new IllegalArgumentException("Chỉ hỗ trợ báo chuyển khoản");
        }
        String operation = input.operationId().strip();
        var existing = payments.findByCreatedByAndOperationId(actor.getId(), operation);
        if (existing.isPresent()) {
            var saved = existing.get();
            if (saved.invoiceId.equals(invoiceId) && saved.amount == input.amount() && saved.paidAt.equals(input.paidAt())
                    && saved.method.equals(input.method()) && Objects.equals(saved.component, input.component())
                    && Objects.equals(saved.note, clean(input.note()))) return new Saved(saved.id);
            throw new ConflictException("Mã giao dịch đã được sử dụng");
        }
        validatePayment(invoice, input.amount(), input.component());
        var receipt = new RentalPayment();
        receipt.propertyId = propertyId;
        receipt.invoiceId = invoice.id;
        receipt.createdBy = actor.getId();
        receipt.operationId = operation;
        receipt.amount = input.amount();
        receipt.paidAt = input.paidAt();
        receipt.method = input.method();
        receipt.component = input.component();
        receipt.note = clean(input.note());
        receipt.status = scope.renter() ? "PENDING" : "RECORDED";
        receipt.createdAt = now();
        payments.save(receipt);
        if (scope.renter()) {
            notices.send(propertyId, scope.property().ownerId, "Yêu cầu thanh toán",
                    "Có giao dịch kỳ " + invoice.period + " đang chờ xác nhận.");
        } else {
            var tenant = tenants.findByPropertyIdAndId(propertyId, contract.tenantId).orElseThrow(RentalAccess::missing);
            notices.send(propertyId, tenant.userId, "Đã ghi nhận tiền", "Đã cập nhật công nợ kỳ " + invoice.period + ".");
        }
        return new Saved(receipt.id);
    }

    Saved review(User actor, String propertyId, String id, ReviewInput input) {
        access.write(actor, propertyId, "payments");
        var receipt = payments.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (!"PENDING".equals(receipt.status)) throw new ConflictException("Yêu cầu đã được xử lý");
        if (actor.getId().equals(receipt.createdBy)) throw denied();
        var invoice = invoices.findByPropertyIdAndId(propertyId, receipt.invoiceId).orElseThrow(RentalAccess::missing);
        if (input.approve()) {
            validatePayment(invoice, receipt.amount, receipt.component);
            receipt.status = "APPROVED";
        } else {
            if (clean(input.reason()) == null) throw new IllegalArgumentException("Cần nhập lý do từ chối");
            receipt.status = "REJECTED";
            receipt.reason = clean(input.reason());
        }
        receipt.reviewedBy = actor.getId();
        receipt.reviewedAt = now();
        var contract = contracts.findByPropertyIdAndId(propertyId, invoice.contractId).orElseThrow(RentalAccess::missing);
        var tenant = tenants.findByPropertyIdAndId(propertyId, contract.tenantId).orElseThrow(RentalAccess::missing);
        if (receipt.createdBy.equals(tenant.userId)) {
            notices.send(propertyId, receipt.createdBy, "Thanh toán kỳ " + invoice.period,
                    input.approve() ? "Chủ trọ đã xác nhận giao dịch." : "Yêu cầu bị từ chối. " + receipt.reason);
        }
        return new Saved(receipt.id);
    }

    private void validatePayment(RentalInvoice invoice, long amount, String component) {
        var posted = payments.findByInvoiceId(invoice.id).stream().filter(RentalPayment::posted).toList();
        long paid = posted.stream().mapToLong(p -> p.amount).sum();
        if (amount > invoice.total - paid) throw new ConflictException("Số tiền vượt dư nợ hóa đơn");
        if (component == null) return;
        if (invoice.discount > 0) throw new IllegalArgumentException("Hóa đơn có giảm trừ chỉ hỗ trợ thanh toán chung");
        long max = switch (component) {
            case "RENT" -> invoice.rent;
            case "ELECTRIC" -> invoice.electricAmount;
            case "WATER" -> invoice.waterAmount;
            case "SERVICE" -> invoice.serviceAmount;
            default -> throw new IllegalArgumentException("Khoản thanh toán không hợp lệ");
        };
        long allocated = posted.stream().filter(p -> component.equals(p.component)).mapToLong(p -> p.amount).sum();
        if (amount > max - allocated) throw new ConflictException("Số tiền vượt dư nợ của khoản đã chọn");
    }
}
