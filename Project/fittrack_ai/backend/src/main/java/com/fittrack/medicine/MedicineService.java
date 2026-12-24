package com.fittrack.medicine;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.medicine.MedicineDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MedicineService {
    static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final int MAX_PER_USER = 100;
    private static final int ADHERENCE_DAYS = 30;
    private static final int MAX_RANGE_DAYS = 62;

    private final MedicineRepository medicines;
    private final MedicineDoseRepository doses;

    /** Current medicines first, finished courses last. */
    @Transactional(readOnly = true)
    public List<MedicineResponse> list(User user) {
        LocalDateTime now = now();
        Map<String, List<MedicineDose>> recorded = recorded(user, now.toLocalDate().minusDays(ADHERENCE_DAYS - 1), now.toLocalDate());
        return medicines.findByUserIdOrderByNameAsc(user.getId()).stream()
                .map(medicine -> response(medicine, recorded.getOrDefault(medicine.getId(), List.of()), now))
                .sorted(Comparator.comparing(MedicineResponse::finished))
                .toList();
    }

    /** Planned doses and everything that was recorded, by date and time. */
    @Transactional(readOnly = true)
    public List<DoseResponse> doses(User user, LocalDate from, LocalDate to) {
        if (from.isAfter(to) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw new IllegalArgumentException("Khoảng ngày không hợp lệ hoặc dài hơn " + MAX_RANGE_DAYS + " ngày");
        }
        LocalDateTime now = now();
        Map<String, List<MedicineDose>> recorded = recorded(user, from, to);
        List<DoseResponse> result = new ArrayList<>();
        for (Medicine medicine : medicines.findByUserIdOrderByNameAsc(user.getId())) {
            Map<LocalDateTime, MedicineDose> slots = slots(recorded.getOrDefault(medicine.getId(), List.of()));
            for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
                for (LocalTime time : MedicineSchedule.planned(medicine, date)) {
                    if (!slots.containsKey(date.atTime(time))) {
                        result.add(dose(medicine, date, time, null, missed(medicine, date.atTime(time), now)));
                    }
                }
            }
            slots.values().forEach(dose -> result.add(dose(medicine, dose.getDoseDate(), dose.getDoseTime(), dose.getStatus(), false)));
        }
        result.sort(Comparator.comparing(DoseResponse::date).thenComparing(DoseResponse::time));
        return result;
    }

    @Transactional
    public MedicineResponse create(User user, MedicineRequest request) {
        if (medicines.countByUserId(user.getId()) >= MAX_PER_USER) {
            throw new IllegalArgumentException("Mỗi tài khoản lưu tối đa " + MAX_PER_USER + " loại thuốc");
        }
        Medicine medicine = new Medicine();
        medicine.setUser(user);
        medicine.setCreatedAt(now());
        apply(medicine, request);
        return response(medicines.save(medicine), List.of(), now());
    }

    @Transactional
    public MedicineResponse update(User user, String id, MedicineRequest request) {
        Medicine medicine = owned(user, id);
        apply(medicine, request);
        return withHistory(user, medicine);
    }

    @Transactional
    public void delete(User user, String id) {
        medicines.delete(owned(user, id));
    }

    @Transactional
    public MedicineResponse record(User user, String id, DoseRequest request) {
        Medicine medicine = owned(user, id);
        LocalDate today = now().toLocalDate();
        if (request.date().isAfter(today)) throw new IllegalArgumentException("Chưa thể ghi cữ thuốc của ngày sắp tới");
        if (request.date().isBefore(today.minusDays(MAX_RANGE_DAYS))) throw new IllegalArgumentException("Chỉ ghi được cữ thuốc trong " + MAX_RANGE_DAYS + " ngày gần đây");
        LocalTime time = request.time().truncatedTo(ChronoUnit.MINUTES);
        MedicineDose dose = doses.findByMedicineIdAndDoseDateAndDoseTime(id, request.date(), time).orElse(null);
        if (MedicineSchedule.times(medicine).isEmpty() && request.date().atTime(time).isAfter(now().plusMinutes(5))) {
            throw new IllegalArgumentException("Giờ uống không được ở tương lai");
        }
        if (dose == null && request.status() != null && !MedicineSchedule.times(medicine).isEmpty()
                && !MedicineSchedule.planned(medicine, request.date()).contains(time)) {
            throw new IllegalArgumentException("Thuốc không có cữ này trong lịch");
        }
        if (dose == null ? request.status() == null : dose.getStatus() == request.status()) return withHistory(user, medicine);

        if (dose != null && medicine.getStock() != null) medicine.setStock(medicine.getStock().add(dose.getStockUsed()));
        if (request.status() == null) {
            doses.delete(dose);
        } else {
            if (dose == null) {
                dose = new MedicineDose();
                dose.setMedicine(medicine);
                dose.setDoseDate(request.date());
                dose.setDoseTime(time);
            }
            dose.setStatus(request.status());
            dose.setRecordedAt(now());
            dose.setStockUsed(BigDecimal.ZERO);
            if (request.status() == MedicineDose.Status.TAKEN && medicine.getStock() != null) {
                BigDecimal used = medicine.getAmount().min(medicine.getStock());
                dose.setStockUsed(used);
                medicine.setStock(medicine.getStock().subtract(used));
            }
            doses.save(dose);
        }
        doses.flush();
        return withHistory(user, medicine);
    }

    private void apply(Medicine medicine, MedicineRequest request) {
        if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
            throw new IllegalArgumentException("Ngày kết thúc phải từ ngày bắt đầu trở đi");
        }
        String times = Optional.ofNullable(request.times()).orElse(List.of()).stream()
                .map(time -> time.truncatedTo(ChronoUnit.MINUTES)).distinct().sorted().map(LocalTime::toString).collect(Collectors.joining(","));
        List<DayOfWeek> chosen = Optional.ofNullable(request.daysOfWeek()).orElse(List.of());
        if (!times.isEmpty() && chosen.isEmpty()) throw new IllegalArgumentException("Vui lòng chọn ít nhất một ngày trong tuần");
        String days = times.isEmpty() ? "" : chosen.stream().distinct().sorted().map(Enum::name).collect(Collectors.joining(","));

        LocalDateTime now = now();
        boolean sameSchedule = medicine.getScheduleSince() != null && times.equals(medicine.getDoseTimes())
                && days.equals(medicine.getDaysOfWeek()) && request.startDate().equals(medicine.getStartDate());
        if (!sameSchedule) medicine.setScheduleSince(now);
        medicine.setName(request.name().trim());
        medicine.setAmount(request.amount());
        medicine.setUnit(request.unit().trim());
        medicine.setDoseTimes(times);
        medicine.setDaysOfWeek(days);
        medicine.setStartDate(request.startDate());
        medicine.setEndDate(request.endDate());
        medicine.setStock(request.stock());
        medicine.setNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
        medicine.setReminderEnabled(request.reminderEnabled());
        medicine.setNextRunAt(request.reminderEnabled() ? MedicineSchedule.next(medicine, now) : null);
    }

    private Medicine owned(User user, String id) {
        return medicines.findOwnedForUpdate(id, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thuốc"));
    }

    private MedicineResponse withHistory(User user, Medicine medicine) {
        LocalDateTime now = now();
        return response(medicine, recorded(user, now.toLocalDate().minusDays(ADHERENCE_DAYS - 1), now.toLocalDate())
                .getOrDefault(medicine.getId(), List.of()), now);
    }

    private Map<String, List<MedicineDose>> recorded(User user, LocalDate from, LocalDate to) {
        return doses.findForUser(user.getId(), from, to).stream().collect(Collectors.groupingBy(dose -> dose.getMedicine().getId()));
    }

    private static Map<LocalDateTime, MedicineDose> slots(List<MedicineDose> recorded) {
        return recorded.stream().collect(Collectors.toMap(dose -> dose.getDoseDate().atTime(dose.getDoseTime()), dose -> dose));
    }

    private static DoseResponse dose(Medicine medicine, LocalDate date, LocalTime time, MedicineDose.Status status, boolean late) {
        return new DoseResponse(medicine.getId(), medicine.getName(), medicine.getAmount(), medicine.getUnit(), date, time.toString(), status, late);
    }

    private static boolean missed(Medicine medicine, LocalDateTime dose, LocalDateTime now) {
        return dose.isBefore(now) && !dose.isBefore(medicine.getScheduleSince());
    }

    private static MedicineResponse response(Medicine medicine, List<MedicineDose> recorded, LocalDateTime now) {
        Map<LocalDateTime, MedicineDose> slots = slots(recorded);
        int due = 0;
        int taken = 0;
        for (int back = 0; back < ADHERENCE_DAYS; back++) {
            LocalDate date = now.toLocalDate().minusDays(back);
            for (LocalTime time : MedicineSchedule.planned(medicine, date)) {
                MedicineDose dose = slots.get(date.atTime(time));
                if (dose == null && !missed(medicine, date.atTime(time), now)) continue;
                due++;
                if (dose != null && dose.getStatus() == MedicineDose.Status.TAKEN) taken++;
            }
        }
        boolean finished = medicine.getEndDate() != null && medicine.getEndDate().isBefore(now.toLocalDate());
        return new MedicineResponse(medicine.getId(), medicine.getName(), medicine.getAmount(), medicine.getUnit(),
                MedicineSchedule.times(medicine).stream().map(LocalTime::toString).toList(), MedicineSchedule.days(medicine), medicine.getStartDate(), medicine.getEndDate(),
                medicine.getStock(), MedicineSchedule.stockDays(medicine), medicine.getNote(), medicine.isReminderEnabled(),
                finished, due, taken);
    }

    private static LocalDateTime now() {
        return LocalDateTime.now(ZONE);
    }
}
