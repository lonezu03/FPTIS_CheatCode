package com.fittrack.rental;

import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/rentals")
@RequiredArgsConstructor
public class RentalController {
    private final RentalWorkspaceService workspace;
    private final RentalPropertyService properties;
    private final RentalLeaseService leases;
    private final RentalBillingService billing;
    private final RentalNoticeService notices;

    @GetMapping
    Portfolio list(@AuthenticationPrincipal User user) {
        return workspace.list(user);
    }

    @GetMapping("/{id}")
    Workspace view(@AuthenticationPrincipal User user, @PathVariable String id,
                   @RequestParam(required = false) String month) {
        return workspace.view(user, id, month);
    }

    @PostMapping
    Saved addProperty(@AuthenticationPrincipal User user,
                     @Valid @RequestBody PropertyInput input) {
        return properties.saveProperty(user, null, input);
    }

    @PutMapping("/{id}")
    Saved editProperty(@AuthenticationPrincipal User user,
                      @PathVariable String id, @Valid @RequestBody PropertyInput input) {
        return properties.saveProperty(user, id, input);
    }

    @DeleteMapping("/{id}")
    void deleteProperty(@AuthenticationPrincipal User user, @PathVariable String id) {
        properties.deleteProperty(user, id);
    }

    @PostMapping("/{propertyId}/rooms")
    Saved addRoom(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                     @Valid @RequestBody RoomInput input) {
        return properties.saveRoom(user, propertyId, null, input);
    }

    @PutMapping("/{propertyId}/rooms/{id}")
    Saved editRoom(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                      @PathVariable String id, @Valid @RequestBody RoomInput input) {
        return properties.saveRoom(user, propertyId, id, input);
    }

    @DeleteMapping("/{propertyId}/rooms/{id}")
    void deleteRoom(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        properties.deleteRoom(user, propertyId, id);
    }

    @PostMapping("/{propertyId}/tenants")
    Saved addTenant(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                     @Valid @RequestBody TenantInput input) {
        return properties.saveTenant(user, propertyId, null, input);
    }

    @PutMapping("/{propertyId}/tenants/{id}")
    Saved editTenant(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                      @PathVariable String id, @Valid @RequestBody TenantInput input) {
        return properties.saveTenant(user, propertyId, id, input);
    }

    @DeleteMapping("/{propertyId}/tenants/{id}")
    void deleteTenant(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        properties.deleteTenant(user, propertyId, id);
    }

    @PostMapping("/{propertyId}/contracts")
    Saved addContract(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                     @Valid @RequestBody ContractInput input) {
        return leases.saveContract(user, propertyId, null, input);
    }

    @PutMapping("/{propertyId}/contracts/{id}")
    Saved editContract(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                      @PathVariable String id, @Valid @RequestBody ContractInput input) {
        return leases.saveContract(user, propertyId, id, input);
    }

    @DeleteMapping("/{propertyId}/contracts/{id}")
    void deleteContract(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        leases.deleteContract(user, propertyId, id);
    }

    @PostMapping("/{propertyId}/readings")
    Saved addReading(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                     @Valid @RequestBody ReadingInput input) {
        return leases.saveReading(user, propertyId, null, input);
    }

    @PutMapping("/{propertyId}/readings/{id}")
    Saved editReading(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                      @PathVariable String id, @Valid @RequestBody ReadingInput input) {
        return leases.saveReading(user, propertyId, id, input);
    }

    @DeleteMapping("/{propertyId}/readings/{id}")
    void deleteReading(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        leases.deleteReading(user, propertyId, id);
    }

    @PutMapping("/{propertyId}/bank")
    Saved bank(@AuthenticationPrincipal User user, @PathVariable String propertyId, @Valid @RequestBody BankInput input) {
        return properties.bank(user, propertyId, input);
    }

    @PutMapping("/{propertyId}/staff")
    Saved grant(@AuthenticationPrincipal User user, @PathVariable String propertyId, @Valid @RequestBody StaffInput input) {
        return properties.grant(user, propertyId, input);
    }

    @DeleteMapping("/{propertyId}/staff/{id}")
    void revoke(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        properties.revoke(user, propertyId, id);
    }

    @PostMapping("/{propertyId}/contracts/{id}/end")
    Saved end(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id,
              @RequestParam LocalDate date, @RequestParam long version) {
        return leases.endContract(user, propertyId, id, date, version);
    }

    @PostMapping("/{propertyId}/invoices")
    Count issue(@AuthenticationPrincipal User user, @PathVariable String propertyId, @Valid @RequestBody InvoiceInput input) {
        return billing.issue(user, propertyId, input);
    }

    @DeleteMapping("/{propertyId}/invoices/{id}")
    void deleteInvoice(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        billing.deleteInvoice(user, propertyId, id);
    }

    @PostMapping("/{propertyId}/invoices/{id}/payments")
    Saved pay(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id,
              @Valid @RequestBody PaymentInput input) {
        return billing.pay(user, propertyId, id, input);
    }

    @PostMapping("/{propertyId}/payments/{id}/review")
    Saved review(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id,
                 @Valid @RequestBody ReviewInput input) {
        return billing.review(user, propertyId, id, input);
    }

    @PostMapping("/{propertyId}/notices")
    Count announce(@AuthenticationPrincipal User user, @PathVariable String propertyId,
                   @Valid @RequestBody NoticeInput input) {
        return notices.announce(user, propertyId, input);
    }

    @PostMapping("/{propertyId}/notices/{id}/read")
    Saved read(@AuthenticationPrincipal User user, @PathVariable String propertyId, @PathVariable String id) {
        return notices.read(user, propertyId, id);
    }
}
