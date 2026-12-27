package com.fittrack.rental;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class RentalDtos {
    private RentalDtos() {}

    public record PropertyInput(@NotBlank @Size(max = 120) String name, @Size(max = 300) String address, @Min(0) Long version) {}
    public record BankInput(@Size(max = 120) String bankName, @Size(max = 60) String accountNumber,
                            @Size(max = 120) String accountName, @Size(max = 500) String qrUrl, @NotNull @Min(0) Long version) {}
    public record StaffInput(@NotBlank @Size(max = 255) String userId,
                             @NotEmpty @Size(max = 6) Set<@NotBlank String> permissions,
                             @Size(max = 255) String id, @Min(0) Long version) {}
    public record RoomInput(@NotBlank @Size(max = 80) String name, @NotNull @Min(0) @Max(999999999999L) Long rent,
                            boolean maintenance, @Size(max = 500) String note, @Min(0) Long version) {}
    public record TenantInput(@NotBlank @Size(max = 120) String name, @Size(max = 32) String phone,
                              @Size(max = 500) String note, @Size(max = 255) String userId, @Min(0) Long version) {}
    public record ContractInput(@NotBlank String roomId, @NotBlank String tenantId, @NotNull LocalDate startDate,
                                LocalDate endDate, @NotNull @Min(0) @Max(999999999999L) Long rent,
                                @NotNull @Min(0) @Max(999999999999L) Long deposit, @Size(max = 500) String note,
                                @Min(0) Long version) {}
    public record ReadingInput(@NotBlank String roomId, @NotBlank String month,
                               @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 3) BigDecimal electricPrevious,
                               @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 3) BigDecimal electricCurrent,
                               @NotNull @Min(0) @Max(999999999) Long electricRate,
                               @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 3) BigDecimal waterPrevious,
                               @NotNull @DecimalMin("0") @Digits(integer = 10, fraction = 3) BigDecimal waterCurrent,
                               @NotNull @Min(0) @Max(999999999) Long waterRate, @Min(0) Long version) {}
    // Explicit contract choices also support bulk invoicing without guessing on mid-month changes.
    public record InvoiceChoice(@NotBlank String contractId, @NotBlank String revision) {}
    public record InvoiceInput(@NotEmpty @Size(max = 200) List<@NotNull @Valid InvoiceChoice> choices, @NotBlank String month,
                               LocalDate dueDate, @Min(0) @Max(999999999999L) long serviceAmount,
                               @Min(0) @Max(999999999999L) long discount, @Size(max = 500) String note) {}
    public record PaymentInput(@NotBlank @Size(max = 80) String operationId,
                               @NotNull @Pattern(regexp = "REPORT_TRANSFER|RECORD_RECEIPT") String intent,
                               @NotNull @Min(1) @Max(9007199254740991L) Long amount, @NotNull LocalDate paidAt,
                               @NotNull @Pattern(regexp = "CASH|BANK_TRANSFER") String method,
                               @Pattern(regexp = "RENT|ELECTRIC|WATER|SERVICE") String component,
                               @Size(max = 500) String note) {}
    public record ReviewInput(@NotNull Boolean approve, @Size(max = 500) String reason) {}
    public record NoticeInput(@NotEmpty @Size(max = 200) Map<@NotBlank String, @NotNull @Min(0) Long> tenantVersions,
                              @NotBlank @Size(max = 160) String title, @NotBlank @Size(max = 1000) String message) {}

    public record Saved(String id) {}
    public record Count(int count) {}
    public record PropertyView(String id, String name, String address, String role, Set<String> permissions, long version) {}
    public record Portfolio(String userId, List<PropertyView> properties) {}
    public record StaffView(String id, String userId, String name, Set<String> permissions, long version) {}
    public record RoomView(String id, String name, Long rent, String status, String note, long version) {}
    public record TenantView(String id, String name, String phone, String note, String userId, boolean linked, long version) {}
    public record ContractView(String id, String roomId, String roomName, String tenantId, String tenantName,
                               LocalDate startDate, LocalDate endDate, long rent, Long deposit,
                               String note, String status, long version, String billingRevision) {}
    public record ReadingView(String id, String roomId, String month, BigDecimal electricPrevious,
                              BigDecimal electricCurrent, long electricRate, BigDecimal waterPrevious,
                              BigDecimal waterCurrent, long waterRate, boolean invoiced, long version) {}
    public record PaymentView(String id, long amount, LocalDate paidAt, String method, String component,
                              String status, String note, String reason) {}
    public record InvoiceView(String id, String roomId, String roomName, String contractId, String tenantName,
                              String month, LocalDate dueDate, long rent, long electricAmount, long waterAmount,
                              long serviceAmount, long discount, long total, long paid, long balance, String status,
                              String note, ReadingView reading, List<PaymentView> payments, boolean canDelete) {}
    public record NoticeView(String id, String title, String message, LocalDateTime createdAt, boolean read) {}
    public record Workspace(PropertyView property, String month, LocalDate today, BankInput bank, List<StaffView> staff,
                            List<RoomView> rooms, List<TenantView> tenants, List<ContractView> contracts,
                            List<ReadingView> readings, List<InvoiceView> invoices, List<NoticeView> notices) {}
}
