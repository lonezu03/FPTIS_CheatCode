package com.fittrack.rental;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.common.exception.ConflictException;
import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class RentalIntegrationTest {
    @Autowired RentalPropertyService properties;
    @Autowired RentalLeaseService leases;
    @Autowired RentalBillingService billing;
    @Autowired RentalWorkspaceService workspace;
    @Autowired RentalNoticeService notices;
    @Autowired UserRepository users;
    @Autowired WebApplicationContext context;

    static final LocalDate START = LocalDate.of(2026, 1, 1);
    static final String MONTH = "2026-03";
    MockMvc mvc;
    User owner, renter;
    String site, room, tenant, contract;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        owner = account();
        renter = account();
        site = properties.saveProperty(owner, null, new PropertyInput("Nhà Mây", "Hà Nội", null)).id();
        room = addRoom("101");
        tenant = properties.saveTenant(owner, site, null, new TenantInput("Minh", "0123", "Nội bộ", renter.getId(), null)).id();
        contract = addLease(room, tenant, START);
    }

    User account() {
        return users.saveAndFlush(User.builder().email(UUID.randomUUID() + "@example.test")
                .password("encoded").rentalEnabled(true).fullName("An").build());
    }

    String addRoom(String name) {
        return properties.saveRoom(owner, site, null, new RoomInput(name, 1000000L, false, "Nội bộ", null)).id();
    }

    String addLease(String roomId, String tenantId, LocalDate from) {
        return leases.saveContract(owner, site, null,
                new ContractInput(roomId, tenantId, from, null, 1000000L, 500000L, null, null)).id();
    }

    ReadingInput meter(String roomId) {
        return new ReadingInput(roomId, MONTH, BigDecimal.ZERO, new BigDecimal("5.125"), 3500L,
                BigDecimal.TEN, new BigDecimal("12"), 10000L, null);
    }

    InvoiceInput issue(long discount, String... ids) {
        var leases = view(owner).contracts();
        var choices = List.of(ids).stream().map(id -> new InvoiceChoice(id,
                leases.stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow().billingRevision())).toList();
        return new InvoiceInput(choices, MONTH, START.plusMonths(3), 50000, discount, null);
    }

    String bill() {
        leases.saveReading(owner, site, null, meter(room));
        billing.issue(owner, site, issue(0, contract));
        return view(owner).invoices().getFirst().id();
    }

    PaymentInput transfer(long amount, String component) {
        return new PaymentInput(UUID.randomUUID().toString(), "RECORD_RECEIPT", amount, START.plusMonths(3),
                "BANK_TRANSFER", component, null);
    }

    PaymentInput report(long amount, String component) {
        return new PaymentInput(UUID.randomUUID().toString(), "REPORT_TRANSFER", amount, START.plusMonths(3),
                "BANK_TRANSFER", component, null);
    }

    Workspace view(User actor) { return workspace.view(actor, site, MONTH); }
    RequestPostProcessor as(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(user, null, List.of()));
    }

    @Test
    void apiRequiresModuleAndPropertyAccessEvenForAdmins() throws Exception {
        var other = account();
        other.setRentalEnabled(false);
        String base = "/api/rentals";
        mvc.perform(get(base)).andExpect(status().isUnauthorized());
        mvc.perform(get(base).with(as(other))).andExpect(status().isForbidden());
        mvc.perform(post(base + "/" + site + "/rooms").with(as(other))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        other.setRole("ADMIN");
        mvc.perform(get(base).with(as(other))).andExpect(status().isOk())
                .andExpect(jsonPath("$.properties.length()").value(0));
        mvc.perform(get(base + "/" + site).with(as(other))).andExpect(status().isNotFound());
        mvc.perform(get(base + "/" + site + "?month=2026-13").with(as(owner))).andExpect(status().isBadRequest());
        mvc.perform(get(base + "/" + site).with(as(owner))).andExpect(status().isOk())
                .andExpect(jsonPath("$.property.role").value("OWNER")).andExpect(jsonPath("$.rooms[0].name").value("101"));
        owner.setRentalEnabled(false);
        mvc.perform(get(base + "/" + site).with(as(owner))).andExpect(status().isForbidden());
        owner.setRentalEnabled(true);
        assertThat(view(owner).rooms()).hasSize(1);
    }

    @Test
    void scopesStaffAndRenterAndRemovesAccessWithoutDeletingData() {
        var staff = account();
        var otherRoom = addRoom("102");
        var other = properties.saveTenant(owner, site, null, new TenantInput("Lan", null, null, null, null));
        addLease(otherRoom, other.id(), START);
        var membership = properties.grant(owner, site, new StaffInput(staff.getId(), Set.of("readings"), null, null));
        var limited = view(staff);
        assertThat(limited.rooms()).hasSize(2).allSatisfy(r -> {
            assertThat(r.status()).isEqualTo("OCCUPIED");
            assertThat(r.rent()).isNull();
            assertThat(r.note()).isNull();
        });
        assertThat(limited.tenants()).isEmpty();
        assertThat(limited.contracts()).isEmpty();
        assertThat(limited.bank()).isNull();
        assertThatThrownBy(() -> billing.issue(staff, site, issue(0, contract))).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> properties.grant(owner, site, new StaffInput(renter.getId(), Set.of("payments"), null, null)))
                .isInstanceOf(ConflictException.class);
        leases.saveReading(staff, site, null, meter(room));
        assertThat(workspace.view(staff, site, "2026-04").readings().getFirst().invoiced()).isFalse();
        billing.issue(owner, site, issue(0, contract));
        assertThat(workspace.view(staff, site, "2026-04").readings().getFirst().invoiced()).isTrue();
        assertThat(view(staff).invoices()).isEmpty();
        assertThat(view(renter).rooms()).isEmpty();
        assertThat(view(renter).contracts()).singleElement().extracting(ContractView::roomName).isEqualTo("101");
        assertThatThrownBy(() -> properties.deleteRoom(renter, site, otherRoom)).isInstanceOf(AccessDeniedException.class);
        properties.revoke(owner, site, membership.id());
        assertThatThrownBy(() -> view(staff)).isInstanceOf(ResourceNotFoundException.class);
        assertThat(view(owner).readings()).hasSize(1);
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, null, 0L));
        assertThatThrownBy(() -> view(renter)).isInstanceOf(ResourceNotFoundException.class);
        assertThat(view(owner).invoices()).hasSize(1);
    }

    @Test
    void rejectsForeignIdentifiersOverlapMaintenanceAndHistoryChanges() {
        var other = properties.saveProperty(owner, null, new PropertyInput("Khu khác", null, null)).id();
        var foreign = properties.saveRoom(owner, other, null, new RoomInput("102", 500L, false, null, null)).id();
        assertThatThrownBy(() -> addLease(foreign, tenant, START)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> leases.saveReading(owner, site, null, meter(foreign))).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> addLease(room, tenant, START.plusDays(5))).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> properties.saveRoom(owner, site, room, new RoomInput("101", 1L, true, null, 0L)))
                .isInstanceOf(ConflictException.class);
        var vacant = properties.saveRoom(owner, site, null, new RoomInput("103", 0L, true, null, null)).id();
        assertThatThrownBy(() -> addLease(vacant, tenant, START)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> properties.deleteTenant(owner, site, tenant)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> billing.issue(owner, site, issue(0, contract))).isInstanceOf(IllegalArgumentException.class);
        bill();
        var reading = view(owner).readings().getFirst();
        assertThatThrownBy(() -> leases.saveReading(owner, site, reading.id(), meter(room))).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> leases.deleteReading(owner, site, reading.id())).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> billing.issue(owner, site, issue(0, contract))).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> leases.endContract(owner, site, contract, START, 0)).isInstanceOf(ConflictException.class);
        leases.endContract(owner, site, contract, START.plusMonths(3), 0);
        assertThatThrownBy(() -> addLease(room, tenant, START.plusMonths(3))).isInstanceOf(ConflictException.class);
        addLease(room, tenant, START.plusMonths(3).plusDays(1));
        assertThat(view(owner).contracts()).hasSize(2);
    }

    @Test
    void batchIsAtomicAndInvoicesKeepTheirOriginalPrices() {
        var second = addRoom("102");
        var lease = addLease(second, tenant, START);
        leases.saveReading(owner, site, null, meter(room));
        assertThatThrownBy(() -> billing.issue(owner, site, issue(0, contract, lease))).isInstanceOf(IllegalArgumentException.class);
        assertThat(view(owner).invoices()).isEmpty();
        assertThat(view(renter).notices()).isEmpty();
        leases.saveReading(owner, site, null, meter(second));
        assertThat(billing.issue(owner, site, issue(10000, contract, lease)).count()).isEqualTo(2);
        leases.saveContract(owner, site, contract, new ContractInput(room, tenant, START, null, 1L, 0L, null, 0L));
        var invoice = view(renter).invoices().getFirst();
        assertThat(invoice.total()).isEqualTo(1077938L);
        assertThatThrownBy(() -> billing.pay(owner, site, invoice.id(), transfer(1, "WATER")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void transferWaitsForReviewAndAllocationLimitsApplyToBothPaths() {
        String id = bill();
        var input = report(17938, "ELECTRIC");
        var request = billing.pay(renter, site, id, input);
        assertThat(billing.pay(renter, site, id, input)).isEqualTo(request);
        assertThat(view(owner).invoices().getFirst().paid()).isZero();
        billing.review(owner, site, request.id(), new ReviewInput(true, null));
        assertThatThrownBy(() -> billing.review(owner, site, request.id(), new ReviewInput(true, null)))
                .isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> billing.pay(owner, site, id, transfer(1, "ELECTRIC"))).isInstanceOf(ConflictException.class);
        var rejected = billing.pay(renter, site, id, report(4000, null));
        assertThatThrownBy(() -> billing.review(owner, site, rejected.id(), new ReviewInput(false, " ")))
                .isInstanceOf(IllegalArgumentException.class);
        billing.review(owner, site, rejected.id(), new ReviewInput(false, "Chưa nhận tiền"));
        assertThat(view(renter).invoices().getFirst().balance()).isEqualTo(1070000);
        assertThat(workspace.view(renter, site, "2026-05").invoices()).hasSize(1);
        assertThatThrownBy(() -> billing.deleteInvoice(owner, site, id)).isInstanceOf(ConflictException.class);
        assertThatThrownBy(() -> billing.pay(owner, site, id, transfer(1070001, null))).isInstanceOf(ConflictException.class);
        billing.pay(owner, site, id, transfer(1070000, null));
        assertThat(view(renter).invoices().getFirst().status()).isEqualTo("PAID");
        assertThat(workspace.view(renter, site, "2026-05").invoices()).isEmpty();
    }

    @Test
    void staleChangesCannotReinstateMembershipOrTenantAccess() {
        var worker = account();
        var grant = properties.grant(owner, site, new StaffInput(worker.getId(), Set.of("rooms"), null, null));
        var old = view(owner).staff().getFirst();
        var change = new StaffInput(worker.getId(), Set.of("payments"), old.id(), old.version());
        properties.grant(owner, site, change);
        assertThatThrownBy(() -> properties.grant(owner, site, change)).isInstanceOf(ConflictException.class);
        properties.revoke(owner, site, grant.id());
        assertThatThrownBy(() -> properties.grant(owner, site, change)).isInstanceOf(ConflictException.class);
        assertThat(workspace.list(worker).properties()).isEmpty();
        var profile = view(owner).tenants().getFirst();
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, null, profile.version()));
        var stale = new TenantInput("Minh", null, "Ghi chú mới", renter.getId(), profile.version());
        assertThatThrownBy(() -> properties.saveTenant(owner, site, tenant, stale)).isInstanceOf(ConflictException.class);
        assertThat(workspace.list(renter).properties()).isEmpty();
    }

    @Test
    void billingRejectsChangesToReviewedMeterLeaseOrTenantAndRollsBackWholeBatch() {
        var second = addRoom("102");
        var secondLease = addLease(second, tenant, START);
        leases.saveReading(owner, site, null, meter(second));
        var meter = leases.saveReading(owner, site, null, meter(room));
        var firstPreview = issue(0, secondLease, contract);
        leases.saveReading(owner, site, meter.id(), new ReadingInput(room, MONTH, BigDecimal.ZERO,
                BigDecimal.TEN, 3500L, BigDecimal.TEN, new BigDecimal("12"), 10000L, 0L));
        assertThatThrownBy(() -> billing.issue(owner, site, firstPreview)).isInstanceOf(ConflictException.class);
        assertThat(view(owner).invoices()).isEmpty();
        assertThat(view(renter).notices()).isEmpty();
        var secondPreview = issue(0, contract);
        leases.saveContract(owner, site, contract, new ContractInput(room, tenant, START, null, 2L, 0L, null, 0L));
        assertThatThrownBy(() -> billing.issue(owner, site, secondPreview)).isInstanceOf(ConflictException.class);
        var thirdPreview = issue(0, contract);
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, null, 0L));
        assertThatThrownBy(() -> billing.issue(owner, site, thirdPreview)).isInstanceOf(ConflictException.class);
        assertThat(billing.issue(owner, site, issue(0, contract, secondLease)).count()).isEqualTo(2);
    }

    @Test
    void roleChangesCannotTurnATransferReportIntoAReceiptOrTheReverse() {
        String id = bill();
        var oldReport = report(200000, null);
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, null, 0L));
        var grant = properties.grant(owner, site, new StaffInput(renter.getId(), Set.of("payments"), null, null));
        assertThatThrownBy(() -> billing.pay(renter, site, id, oldReport)).isInstanceOf(ConflictException.class);
        var oldReceipt = transfer(150000, null);
        properties.revoke(owner, site, grant.id());
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, renter.getId(), 1L));
        assertThatThrownBy(() -> billing.pay(renter, site, id, oldReceipt)).isInstanceOf(ConflictException.class);
        var invoice = view(owner).invoices().getFirst();
        assertThat(invoice.paid()).isZero();
        assertThat(invoice.payments()).isEmpty();
    }

    @Test
    void noticesDoNotFollowChangedAccountsAndBankEditsCannotRestoreStaleDetails() {
        var replacement = account();
        var second = account();
        var other = properties.saveTenant(owner, site, null, new TenantInput("An", null, null, second.getId(), null));
        var pending = new NoticeInput(Map.of(tenant, 0L, other.id(), 0L), "Lịch bảo trì", "Chủ nhật");
        properties.saveTenant(owner, site, tenant, new TenantInput("Minh", null, null, replacement.getId(), 0L));
        assertThatThrownBy(() -> notices.announce(owner, site, pending)).isInstanceOf(ConflictException.class);
        assertThat(view(replacement).notices()).isEmpty();
        assertThat(view(second).notices()).isEmpty();
        var updated = new NoticeInput(Map.of(tenant, 1L), "Bảo trì", "Thứ ba");
        assertThat(notices.announce(owner, site, updated).count()).isEqualTo(1);
        var sent = view(replacement).notices().getFirst();
        assertThatThrownBy(() -> notices.read(second, site, sent.id())).isInstanceOf(ResourceNotFoundException.class);
        notices.read(replacement, site, sent.id());
        assertThat(view(replacement).notices().getFirst().read()).isTrue();
        var bank = view(owner).bank();
        assertThatThrownBy(() -> properties.bank(owner, site, new BankInput("A", "111", "An", "http://example.test", bank.version())))
                .isInstanceOf(IllegalArgumentException.class);
        properties.bank(owner, site, new BankInput("A", "222", "An", null, bank.version()));
        assertThatThrownBy(() -> properties.bank(owner, site, bank)).isInstanceOf(ConflictException.class);
        assertThat(view(second).bank().accountNumber()).isEqualTo("222");
    }

    @Test
    void issuingStaffSeeDeleteEligibilityWithoutPaymentDetails() {
        var worker = account();
        properties.grant(owner, site, new StaffInput(worker.getId(), Set.of("invoices"), null, null));
        String invoice = bill();
        assertThat(view(worker).invoices().getFirst().canDelete()).isTrue();
        var pending = billing.pay(renter, site, invoice, report(1000, null));
        var limited = view(worker).invoices().getFirst();
        assertThat(limited.payments()).isEmpty();
        assertThat(limited.canDelete()).isFalse();
        billing.review(owner, site, pending.id(), new ReviewInput(false, "Không nhận được tiền"));
        assertThat(view(worker).invoices().getFirst().canDelete()).isFalse();
        assertThatThrownBy(() -> billing.deleteInvoice(worker, site, invoice)).isInstanceOf(ConflictException.class);
    }

    @Test
    void concurrentCollectionsDoNotOverpayTheSameInvoice() throws Exception {
        String id = bill();
        var barrier = new CyclicBarrier(2);
        Callable<Boolean> collect = () -> {
            barrier.await(5, TimeUnit.SECONDS);
            try {
                billing.pay(owner, site, id, transfer(800000, null));
                return true;
            } catch (ConflictException expected) {
                return false;
            }
        };
        try (var executor = Executors.newFixedThreadPool(2)) {
            var results = executor.invokeAll(List.of(collect, collect), 15, TimeUnit.SECONDS);
            assertThat(results.get(0).get()).isNotEqualTo(results.get(1).get());
        }
        assertThat(view(owner).invoices().getFirst().paid()).isEqualTo(800000);
    }
}
