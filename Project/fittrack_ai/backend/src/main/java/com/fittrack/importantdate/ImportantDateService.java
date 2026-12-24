package com.fittrack.importantdate;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.importantdate.ImportantDateDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ImportantDateService {
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PER_USER = 300;

    private final ImportantDateRepository repository;

    /** Coming dates first, one-time dates that have passed last (most recent first). */
    @Transactional(readOnly = true)
    public List<ImportantDateResponse> list(User user) {
        LocalDate today = LocalDate.now(ZONE);
        return repository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                .map(item -> response(item, today))
                .sorted(Comparator.comparing((ImportantDateResponse item) -> item.daysLeft() < 0)
                        .thenComparing(item -> Math.abs(item.daysLeft()))
                        .thenComparing(ImportantDateResponse::title))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OccurrenceResponse> occurrences(User user, LocalDate from, LocalDate to) {
        if (from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > 370
                || from.getYear() < 1900 || to.getYear() > 2100) {
            throw new IllegalArgumentException("Khoảng ngày không hợp lệ hoặc dài hơn 370 ngày");
        }
        return repository.findByUserIdOrderByCreatedAtAsc(user.getId()).stream()
                .flatMap(item -> ImportantDateOccurrences.between(item, from, to).stream()
                        .map(date -> new OccurrenceResponse(item.getId(), item.getTitle(), item.getKind(), date,
                                ImportantDateOccurrences.years(item, date))))
                .sorted(Comparator.comparing(OccurrenceResponse::date).thenComparing(OccurrenceResponse::title))
                .toList();
    }

    @Transactional
    public ImportantDateResponse create(User user, ImportantDateRequest request) {
        if (repository.countByUserId(user.getId()) >= MAX_PER_USER) {
            throw new IllegalArgumentException("Mỗi tài khoản lưu tối đa " + MAX_PER_USER + " ngày cần nhớ");
        }
        ImportantDate item = new ImportantDate();
        item.setUser(user);
        apply(item, request);
        return response(repository.save(item), LocalDate.now(ZONE));
    }

    @Transactional
    public ImportantDateResponse update(User user, String id, ImportantDateRequest request) {
        ImportantDate item = owned(user, id);
        apply(item, request);
        return response(repository.save(item), LocalDate.now(ZONE));
    }

    @Transactional
    public void delete(User user, String id) {
        repository.delete(owned(user, id));
    }

    private ImportantDate owned(User user, String id) {
        return repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ngày cần nhớ"));
    }

    private void apply(ImportantDate item, ImportantDateRequest request) {
        boolean monthly = request.repeatRule() == ImportantDate.Repeat.MONTHLY;
        boolean lunar = request.calendar() == ImportantDate.CalendarType.LUNAR;
        if (!monthly && request.month() == null) throw new IllegalArgumentException("Vui lòng chọn tháng");
        if (request.repeatRule() == ImportantDate.Repeat.NONE && request.year() == null) {
            throw new IllegalArgumentException("Ngày không lặp lại cần có năm");
        }
        if (lunar && request.day() > 30) throw new IllegalArgumentException("Tháng âm lịch có tối đa 30 ngày");
        if (!lunar && !monthly) {
            // 2024 is a leap year: 29 February stays allowed when the year is unknown.
            int length = YearMonth.of(request.year() == null ? 2024 : request.year(), request.month()).lengthOfMonth();
            if (request.day() > length) throw new IllegalArgumentException("Tháng " + request.month() + " không có ngày " + request.day());
        }
        item.setTitle(request.title().trim());
        item.setKind(request.kind());
        item.setCalendar(request.calendar());
        item.setRepeatRule(request.repeatRule());
        item.setDayOfMonth(request.day());
        item.setMonthOfYear(monthly ? null : request.month());
        item.setYearValue(monthly ? null : request.year());
        item.setRemindDays((request.remindDays() == null ? List.<Integer>of() : request.remindDays()).stream()
                .distinct().sorted(Comparator.reverseOrder()).map(String::valueOf).collect(Collectors.joining(",")));
        item.setNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
    }

    static List<Integer> remindDays(ImportantDate item) {
        return item.getRemindDays().isBlank() ? List.of()
                : Arrays.stream(item.getRemindDays().split(",")).map(Integer::valueOf).toList();
    }

    private ImportantDateResponse response(ImportantDate item, LocalDate today) {
        LocalDate next = ImportantDateOccurrences.next(item, today);
        return new ImportantDateResponse(item.getId(), item.getTitle(), item.getKind(), item.getCalendar(), item.getRepeatRule(),
                item.getDayOfMonth(), item.getMonthOfYear(), item.getYearValue(), remindDays(item), item.getNote(),
                next, ChronoUnit.DAYS.between(today, next), ImportantDateOccurrences.years(item, next));
    }
}
