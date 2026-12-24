package com.fittrack.importantdate;

import com.fittrack.importantdate.ImportantDateDtos.*;
import com.fittrack.user.entity.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Needs the schedule permission (FeatureAccessFilter). */
@RestController
@RequestMapping("/api/important-dates")
@RequiredArgsConstructor
public class ImportantDateController {
    private final ImportantDateService service;

    @GetMapping
    public List<ImportantDateResponse> list(@AuthenticationPrincipal User user) {
        return service.list(user);
    }

    @GetMapping("/occurrences")
    public List<OccurrenceResponse> occurrences(@AuthenticationPrincipal User user,
                                                @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return service.occurrences(user, from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ImportantDateResponse create(@AuthenticationPrincipal User user, @Valid @RequestBody ImportantDateRequest request) {
        return service.create(user, request);
    }

    @PutMapping("/{id}")
    public ImportantDateResponse update(@AuthenticationPrincipal User user, @PathVariable String id,
                                        @Valid @RequestBody ImportantDateRequest request) {
        return service.update(user, id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User user, @PathVariable String id) {
        service.delete(user, id);
    }
}
