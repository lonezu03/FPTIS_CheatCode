package com.fittrack.mobilemenu;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.*;

@Service @RequiredArgsConstructor
public class MobileMenuService {
    public static final List<String> KEYS = List.of("dashboard", "lunch", "fitness",
            "workoutPlans", "exercises", "nutrition", "foods", "health", "planner",
            "quotes", "finance", "journal", "assistant");
    private static final String RENTALS = "rentals";
    public record Entry(@NotBlank String key, @NotNull Boolean visible) {}
    public record Menu(@NotNull @Min(0) Long version,
                       @NotNull @Size(min = 13, max = 14) List<@Valid Entry> modules) {}
    private final MobileMenuRepository repository;
    private final ObjectMapper json;

    public static List<Entry> defaults() { return KEYS.stream().map(key -> new Entry(key, true)).toList(); }
    @Transactional(readOnly = true)
    public Menu get() {
        return get(1);
    }
    @Transactional(readOnly = true)
    public Menu get(int schema) {
        if (schema != 1 && schema != 2) throw new IllegalArgumentException("Phiên bản menu không hợp lệ");
        return response(repository.findById(1).orElseThrow(this::missingSettings), schema == 2);
    }
    @Transactional
    public Menu update(Menu input, String actor) {
        validate(input);
        var settings = repository.lock(1).orElseThrow(this::missingSettings);
        long current = settings.getVersion() == null ? 0 : settings.getVersion();
        if (input.version() != current) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Menu đã được cập nhật. Hãy tải lại, kiểm tra và lưu lại.");
        }
        boolean extended = input.modules().size() > KEYS.size();
        var rows = new ArrayList<>(input.modules());
        // Older Flutter builds require exactly 13 keys. Preserve the extra slot on legacy saves.
        if (!extended) {
            var existing = response(settings, true).modules();
            for (int i = 0; i < existing.size(); i++) {
                if (RENTALS.equals(existing.get(i).key())) rows.add(i, existing.get(i));
            }
        }
        settings.setModulesJson(json.writeValueAsString(rows));
        settings.setUpdatedAt(LocalDateTime.now()); settings.setUpdatedBy(actor);
        return response(repository.saveAndFlush(settings), extended);
    }
    private void validate(Menu menu) {
        if (menu == null || menu.version() == null || menu.version() < 0 || menu.modules() == null
                || menu.modules().size() < KEYS.size() || menu.modules().size() > KEYS.size() + 1) {
            throw new IllegalArgumentException("Cần toàn bộ danh sách module và phiên bản hợp lệ");
        }
        Set<String> seen = new HashSet<>();
        for (var entry : menu.modules()) {
            if (entry == null || entry.visible() == null || entry.key() == null
                    || !(KEYS.contains(entry.key()) || RENTALS.equals(entry.key())) || !seen.add(entry.key())) {
                throw new IllegalArgumentException("Module không hợp lệ, bị trùng hoặc thiếu trạng thái ẩn/hiện");
            }
        }
        if (!seen.containsAll(KEYS)) throw new IllegalArgumentException("Danh sách module không đầy đủ");
    }
    private ResponseStatusException missingSettings() {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Chưa có cấu hình menu app. Kiểm tra migration V35 trước khi sử dụng.");
    }
    private Menu response(MobileMenuSettings row, boolean extended) {
        var entries = new ArrayList<>(Arrays.asList(json.readValue(row.getModulesJson(), Entry[].class)));
        validate(new Menu(row.getVersion(), entries));
        if (extended && entries.size() == KEYS.size()) entries.add(new Entry(RENTALS, true));
        if (!extended) entries.removeIf(e -> RENTALS.equals(e.key()));
        return new Menu(row.getVersion(), entries);
    }
}
