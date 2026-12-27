package com.fittrack.rental;

import com.fittrack.rental.RentalAccess.Scope;
import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

import static com.fittrack.rental.RentalAccess.*;
import static java.util.function.Function.identity;

@Service
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
@RequiredArgsConstructor
class RentalWorkspaceService {
    private final RentalAccess access;
    private final RentalPropertyRepository properties;
    private final RentalStaffRepository staff;
    private final RentalRoomRepository rooms;
    private final RentalTenantRepository tenants;
    private final RentalContractRepository contracts;
    private final RentalReadingRepository readings;
    private final RentalInvoiceRepository invoices;
    private final RentalPaymentRepository payments;
    private final RentalNoticeRepository notices;
    private final UserRepository users;

    Portfolio list(User actor) {
        requireEnabled(actor);
        String userId = actor.getId();
        var grants = staff.findByUserId(userId).stream().collect(Collectors.toMap(m -> m.propertyId, identity()));
        var visible = properties.accessible(userId).stream().map(p -> {
            if (userId.equals(p.ownerId)) return owner(p).view();
            if (grants.containsKey(p.id)) return employee(p, grants.get(p.id)).view();
            return new PropertyView(p.id, p.name, p.address, "TENANT", Set.of(), p.version);
        }).toList();
        return new Portfolio(userId, visible);
    }

    Workspace view(User actor, String id, String selectedMonth) {
        var scope = access.forProperty(actor, id, false);
        var property = scope.property();
        LocalDate date = today();
        YearMonth period = selectedMonth == null ? YearMonth.from(date) : month(selectedMonth);
        boolean billing = scope.renter() || scope.can("payments") || scope.can("invoices");
        boolean leasing = scope.renter() || scope.can("contracts") || scope.can("invoices");
        boolean operations = scope.can("rooms") || scope.can("contracts") || scope.can("readings") || scope.can("invoices");

        var roomList = operations || billing ? rooms.findByPropertyIdOrderByName(id) : List.<RentalRoom>of();
        var customers = scope.renter() ? List.of(scope.tenant())
                : leasing || billing || scope.can("notifications") ? tenants.findByPropertyIdOrderByName(id) : List.<RentalTenant>of();
        var leases = scope.renter() ? contracts.findByPropertyIdAndTenantIdOrderByStartDateDesc(id, scope.tenant().id)
                : operations || billing ? contracts.findByPropertyIdOrderByStartDateDesc(id) : List.<RentalContract>of();
        var roomNames = roomList.stream().collect(Collectors.toMap(r -> r.id, r -> r.name));
        var names = customers.stream().collect(Collectors.toMap(t -> t.id, t -> t.name));
        var busy = leases.stream().filter(c -> c.overlaps(date, date)).map(c -> c.roomId).collect(Collectors.toSet());

        var roomViews = operations ? roomList.stream().map(r -> new RoomView(r.id, r.name,
                scope.can("rooms") || scope.can("contracts") ? r.rent : null,
                r.maintenance ? "MAINTENANCE" : busy.contains(r.id) ? "OCCUPIED" : "VACANT",
                scope.can("rooms") ? r.note : null, r.version)).toList() : List.<RoomView>of();
        var tenantViews = scope.can("contracts") || scope.can("notifications") ? customers.stream().map(t ->
                new TenantView(t.id, t.name, scope.can("contracts") ? t.phone : null,
                        scope.can("contracts") ? t.note : null, scope.owner() ? t.userId : null, t.userId != null, t.version)
        ).toList() : List.<TenantView>of();
        boolean details = scope.renter() || scope.can("contracts");
        var meterViews = scope.can("readings") || scope.can("invoices") ? meters(id, period) : List.<ReadingView>of();
        var roomVersions = roomList.stream().collect(Collectors.toMap(r -> r.id, r -> r.version));
        var tenantVersions = customers.stream().collect(Collectors.toMap(t -> t.id, t -> t.version));
        var current = meterViews.stream().filter(m -> m.month().equals(period.toString()) && !m.invoiced())
                .collect(Collectors.toMap(ReadingView::roomId, identity()));
        var contractViews = leasing ? leases.stream().map(c -> new ContractView(
                c.id, c.roomId, roomNames.get(c.roomId), c.tenantId, names.get(c.tenantId),
                c.startDate, c.endDate, c.rent, details ? c.deposit : null, details ? c.note : null,
                c.startDate.isAfter(date) ? "UPCOMING" : c.overlaps(date, date) ? "ACTIVE" : "ENDED", c.version,
                scope.can("invoices") && current.containsKey(c.roomId)
                        ? RentalBillingService.revision(c, tenantVersions.get(c.tenantId), roomVersions.get(c.roomId),
                                current.get(c.roomId).id(), current.get(c.roomId).version()) : null
        )).toList() : List.<ContractView>of();

        var billViews = billing ? bills(scope, period, date, leases, roomNames, names) : List.<InvoiceView>of();
        var bank = scope.owner() || scope.renter() || scope.can("payments")
                ? new BankInput(property.bankName, property.accountNumber, property.accountName, property.qrUrl, property.version) : null;
        var inbox = notices.findTop50ByPropertyIdAndRecipientIdOrderByCreatedAtDesc(id, actor.getId()).stream()
                .map(n -> new NoticeView(n.id, n.title, n.message, n.createdAt, n.readAt != null)).toList();
        return new Workspace(scope.view(), period.toString(), date, bank, scope.owner() ? team(id) : List.of(),
                roomViews, tenantViews, contractViews, meterViews, billViews, inbox);
    }

    private List<StaffView> team(String propertyId) {
        var members = staff.findByPropertyId(propertyId);
        if (members.isEmpty()) return List.of();
        var accounts = users.findAllById(members.stream().map(m -> m.userId).toList()).stream()
                .collect(Collectors.toMap(User::getId, identity()));
        return members.stream().map(m -> {
            var account = accounts.get(m.userId);
            String name = account == null || account.getDeletedAt() != null ? null : account.getFullName();
            return new StaffView(m.id, m.userId, name, grants(m), m.version);
        }).toList();
    }

    private List<ReadingView> meters(String id, YearMonth period) {
        var periods = List.of(period.toString(), period.minusMonths(1).toString());
        var issued = new HashSet<>(invoices.issuedReadings(id, periods));
        return readings.findByPropertyIdAndPeriodIn(id, periods).stream()
                .map(r -> reading(r, issued.contains(r.id))).toList();
    }

    private ReadingView reading(RentalReading meter, boolean invoiced) {
        return new ReadingView(meter.id, meter.roomId, meter.period, meter.electricPrevious, meter.electricCurrent,
                meter.electricRate, meter.waterPrevious, meter.waterCurrent, meter.waterRate, invoiced, meter.version);
    }

    private List<InvoiceView> bills(Scope scope, YearMonth period, LocalDate date, List<RentalContract> leases,
                                    Map<String, String> roomNames, Map<String, String> names) {
        var propertyId = scope.property().id;
        var bills = invoices.visible(propertyId, scope.renter() ? scope.tenant().id : null, period.toString());
        if (bills.isEmpty()) return List.of();
        var residents = leases.stream().collect(Collectors.toMap(c -> c.id, c -> names.get(c.tenantId)));
        var receipts = payments.findByPropertyIdAndInvoiceIdInOrderByCreatedAtDesc(propertyId,
                bills.stream().map(i -> i.id).toList()).stream().collect(Collectors.groupingBy(p -> p.invoiceId));
        var meters = readings.findAllById(bills.stream().map(i -> i.readingId).toList()).stream()
                .filter(r -> propertyId.equals(r.propertyId)).collect(Collectors.toMap(r -> r.id, identity()));

        return bills.stream().map(i -> {
            var rows = receipts.getOrDefault(i.id, List.of());
            long paid = rows.stream().filter(RentalPayment::posted).mapToLong(p -> p.amount).sum();
            String status = paid >= i.total ? "PAID" : i.dueDate != null && i.dueDate.isBefore(date)
                    ? "OVERDUE" : paid > 0 ? "PARTIAL" : "UNPAID";
            var history = scope.can("payments") || scope.renter() ? rows.stream().map(p ->
                    new PaymentView(p.id, p.amount, p.paidAt, p.method, p.component, p.status, p.note, p.reason)
            ).toList() : List.<PaymentView>of();
            return new InvoiceView(i.id, i.roomId, roomNames.get(i.roomId), i.contractId, residents.get(i.contractId),
                    i.period, i.dueDate, i.rent, i.electricAmount, i.waterAmount, i.serviceAmount, i.discount, i.total,
                    paid, i.total - paid, status, i.note, reading(meters.get(i.readingId), true), history,
                    scope.can("invoices") && rows.isEmpty());
        }).toList();
    }
}
