package com.fittrack.medicine;

import com.fittrack.medicine.MedicineDtos.*;
import com.fittrack.user.entity.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Needs the health permission (FeatureAccessFilter). */
@RestController
@RequestMapping("/api/medicines")
@RequiredArgsConstructor
public class MedicineController {
    private final MedicineService service;

    @GetMapping
    public List<MedicineResponse> list(@AuthenticationPrincipal User user) {
        return service.list(user);
    }

    @GetMapping("/doses")
    public List<DoseResponse> doses(@AuthenticationPrincipal User user, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return service.doses(user, from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MedicineResponse create(@AuthenticationPrincipal User user, @Valid @RequestBody MedicineRequest request) {
        return service.create(user, request);
    }

    @PutMapping("/{id}")
    public MedicineResponse update(@AuthenticationPrincipal User user, @PathVariable String id, @Valid @RequestBody MedicineRequest request) {
        return service.update(user, id, request);
    }

    @PutMapping("/{id}/doses")
    public MedicineResponse record(@AuthenticationPrincipal User user, @PathVariable String id, @Valid @RequestBody DoseRequest request) {
        return service.record(user, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User user, @PathVariable String id) {
        service.delete(user, id);
    }
}
