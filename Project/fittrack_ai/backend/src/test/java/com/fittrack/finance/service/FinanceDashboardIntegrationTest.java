package com.fittrack.finance.service;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.finance.dto.FinanceDtos.*;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class FinanceDashboardIntegrationTest {

    @Autowired FinanceService finance;
    @Autowired UserRepository users;
    User owner;
    String bank;
    String cash;
    String food;

    @BeforeEach
    void setup() {
        owner = users.save(User.builder().email("dash-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Dashboard").financeEnabled(true).build());
        bank = finance.createAccount(owner, new AccountRequest("Ngân hàng", "BANK", "VND", amount(1_000_000))).id();
        cash = finance.createAccount(owner, new AccountRequest("Tiền mặt", "CASH", "VND", amount(0))).id();
        food = finance.categories(owner).stream().filter(c -> c.name().equals("Ăn uống")).findFirst().orElseThrow().id();
    }

    @Test
    void balancesFollowIncomeExpenseTransferAndIgnoreVoidedTransactions() {
        String salary = finance.categories(owner).stream().filter(c -> c.name().equals("Lương")).findFirst().orElseThrow().id();
        post("INCOME", 500_000, bank, null, salary, LocalDateTime.of(2026, 9, 2, 8, 0));
        post("EXPENSE", 200_000, bank, null, food, LocalDateTime.of(2026, 9, 3, 8, 0));
        post("TRANSFER", 300_000, bank, cash, null, LocalDateTime.of(2026, 9, 4, 8, 0));
        finance.voidTransaction(owner, post("EXPENSE", 999, cash, null, food, LocalDateTime.of(2026, 9, 5, 8, 0)));

        assertThat(finance.accounts(owner)).extracting(AccountResponse::id, a -> a.currentBalance().longValueExact())
                .containsExactlyInAnyOrder(org.assertj.core.groups.Tuple.tuple(bank, 1_000_000L),
                        org.assertj.core.groups.Tuple.tuple(cash, 300_000L));

        finance.archiveAccount(owner, cash);
        assertThat(finance.dashboard(owner, LocalDate.of(2026, 9, 1)).totalBalance()).isEqualByComparingTo("1000000");
    }

    @Test
    void midnightOnTheFirstBelongsOnlyToTheNewMonth() {
        post("EXPENSE", 100_000, bank, null, food, LocalDate.of(2026, 10, 1).atStartOfDay());
        finance.saveBudget(owner, null, new BudgetRequest(food, LocalDate.of(2026, 9, 1), amount(200_000), false));

        assertThat(finance.dashboard(owner, LocalDate.of(2026, 9, 1)).expense()).isEqualByComparingTo("0");
        assertThat(finance.budgets(owner, LocalDate.of(2026, 9, 1)).getFirst().spent()).isEqualByComparingTo("0");
        assertThat(finance.report(owner, LocalDate.of(2026, 10, 1)).expense()).isEqualByComparingTo("100000");
        assertThat(finance.report(owner, LocalDate.of(2026, 10, 1)).previousExpense()).isEqualByComparingTo("0");
    }

    @Test
    void anOverdueBillStaysOnTheDashboardUntilItIsConfirmed() {
        LocalDate overdue = LocalDate.now().minusDays(40);
        var rule = rule("Tiền điện", "MONTHLY", overdue);

        var dashboard = finance.dashboard(owner, LocalDate.now());
        assertThat(dashboard.upcoming()).extracting(RecurringResponse::id).containsExactly(rule.id());
        assertThat(dashboard.mandatoryRemaining()).isEqualByComparingTo("50000");
    }

    @Test
    void aRuleOnThe31stReturnsToThe31stAfterShortMonths() {
        var rule = rule("Tiền nhà", "MONTHLY", LocalDate.of(2027, 1, 31));
        finance.confirmRecurring(owner, rule.id());
        assertThat(due(rule)).isEqualTo(LocalDate.of(2027, 2, 28));
        finance.confirmRecurring(owner, rule.id());
        assertThat(due(rule)).isEqualTo(LocalDate.of(2027, 3, 31));
    }

    private LocalDate due(RecurringResponse rule) {
        return finance.recurring(owner).stream().filter(r -> r.id().equals(rule.id())).findFirst().orElseThrow().nextDueDate();
    }

    private RecurringResponse rule(String name, String frequency, LocalDate due) {
        return finance.createRecurring(owner, new RecurringRequest(name, "EXPENSE", bank, null, food, null,
                amount(50_000), frequency, due, 1));
    }

    private String post(String type, long value, String from, String to, String category, LocalDateTime at) {
        return finance.createTransaction(owner, new TransactionRequest(type, amount(value), from, to, category, null, at, null, null)).id();
    }

    private static BigDecimal amount(long value) {
        return BigDecimal.valueOf(value);
    }
}
