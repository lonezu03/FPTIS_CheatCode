package com.fittrack.medicine;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.medicine.MedicineDose.Status;
import com.fittrack.medicine.MedicineDtos.*;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class MedicineIntegrationTest {
    private static final List<DayOfWeek> EVERY_DAY = List.of(DayOfWeek.values());

    @Autowired MedicineService service;
    @Autowired MedicineReminders reminders;
    @Autowired MedicineRepository medicines;
    @Autowired UserRepository users;
    @Autowired LunchNotificationRepository notifications;

    private final LocalDate today = LocalDate.now(MedicineService.ZONE);

    private User user() {
        return users.save(User.builder().email("medicine-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Thuốc").role("USER").healthEnabled(true).build());
    }

    private MedicineRequest request(String name, List<LocalTime> times, List<DayOfWeek> days, LocalDate end, String stock) {
        return new MedicineRequest(name, BigDecimal.valueOf(2), "viên", times, days, today.minusDays(40), end,
                stock == null ? null : new BigDecimal(stock), "Sau ăn", true);
    }

    /** Moves the schedule back, as if the medicine had been added earlier. */
    private Medicine since(String id, LocalDateTime moment) {
        Medicine medicine = medicines.findById(id).orElseThrow();
        medicine.setScheduleSince(moment);
        return medicines.save(medicine);
    }

    @Test
    void recordsDosesAndKeepsTheStockInStep() {
        User owner = user();
        var saved = service.create(owner, request(" Vitamin D ", List.of(LocalTime.MIN, LocalTime.of(23, 59), LocalTime.MIN), EVERY_DAY, null, "7"));
        assertEquals("Vitamin D", saved.name());
        assertEquals(List.of("00:00", "23:59"), saved.times());
        assertEquals(1, saved.stockDays());
        since(saved.id(), today.minusDays(2).atStartOfDay());

        var day = service.doses(owner, today, today);
        assertEquals(List.of("00:00", "23:59"), day.stream().map(DoseResponse::time).toList());
        assertTrue(day.getFirst().late());

        var dose = new DoseRequest(today, LocalTime.MIN, Status.TAKEN);
        assertEquals(0, new BigDecimal("5").compareTo(service.record(owner, saved.id(), dose).stock()));
        assertEquals(0, new BigDecimal("5").compareTo(service.record(owner, saved.id(), dose).stock()), "a repeated tap changes nothing");
        assertEquals(1, service.list(owner).getFirst().takenDoses());
        assertEquals(0, new BigDecimal("7").compareTo(service.record(owner, saved.id(), new DoseRequest(today, LocalTime.MIN, Status.SKIPPED)).stock()));
        service.record(owner, saved.id(), new DoseRequest(today, LocalTime.MIN, null));
        assertNull(service.doses(owner, today, today).getFirst().status());

        for (int back = 0; back < 2; back++) for (LocalTime time : List.of(LocalTime.MIN, LocalTime.of(23, 59))) {
            service.record(owner, saved.id(), new DoseRequest(today.minusDays(back), time, Status.TAKEN));
        }
        assertEquals(0, BigDecimal.ZERO.compareTo(service.list(owner).getFirst().stock()), "never below zero");
        assertEquals(0, BigDecimal.ONE.compareTo(service.record(owner, saved.id(), new DoseRequest(today.minusDays(1), LocalTime.of(23, 59), null)).stock()),
                "gives back only what was really taken");
    }

    @Test
    void validatesDosesAndKeepsMedicinesPrivate() {
        User owner = user();
        User other = user();
        assertThrows(IllegalArgumentException.class, () -> service.create(owner, request("A", List.of(LocalTime.NOON), List.of(), null, null)));
        assertThrows(IllegalArgumentException.class, () -> service.create(owner, request("A", List.of(), List.of(), today.minusDays(50), null)));
        var saved = service.create(owner, request("Kháng sinh", List.of(LocalTime.NOON), EVERY_DAY, null, null));
        assertThrows(IllegalArgumentException.class, () -> service.record(owner, saved.id(), new DoseRequest(today.plusDays(1), LocalTime.NOON, Status.TAKEN)));
        assertThrows(IllegalArgumentException.class, () -> service.record(owner, saved.id(), new DoseRequest(today, LocalTime.of(9, 0), Status.TAKEN)));
        assertThrows(ResourceNotFoundException.class, () -> service.record(other, saved.id(), new DoseRequest(today, LocalTime.NOON, Status.TAKEN)));
        assertThrows(ResourceNotFoundException.class, () -> service.delete(other, saved.id()));
        assertTrue(service.list(other).isEmpty());
        assertTrue(service.doses(other, today, today).isEmpty());

        var whenNeeded = service.create(owner, request("Giảm đau", List.of(), EVERY_DAY, null, null));
        service.record(owner, whenNeeded.id(), new DoseRequest(today, LocalTime.MIN, Status.TAKEN));
        assertEquals(1, service.doses(owner, today, today).stream().filter(dose -> dose.medicineId().equals(whenNeeded.id())).count());
        service.delete(owner, whenNeeded.id());
        assertEquals(1, service.list(owner).size());
    }

    @Test
    void doesNotBlameTheUserForDosesBeforeTheSchedule() {
        User owner = user();
        var saved = service.create(owner, request("Sắt", List.of(LocalTime.MIN), EVERY_DAY, null, null));
        assertEquals(0, saved.dueDoses());
        assertTrue(service.doses(owner, today.minusDays(5), today.minusDays(1)).isEmpty());
        since(saved.id(), today.minusDays(3).atStartOfDay());
        assertEquals(4, service.list(owner).getFirst().dueDoses());
        var ended = service.update(owner, saved.id(), request("Sắt", List.of(LocalTime.MIN), EVERY_DAY, today.minusDays(1), null));
        assertTrue(ended.finished());
        assertEquals(3, ended.dueDoses());
        assertNull(medicines.findById(saved.id()).orElseThrow().getNextRunAt());
    }

    @Test
    void remindsOncePerDoseAndSkipsRecordedOnes() {
        User owner = user();
        var saved = service.create(owner, request("Canxi", List.of(LocalTime.of(0, 0), LocalTime.of(0, 1)), EVERY_DAY, null, "8"));
        Medicine medicine = since(saved.id(), today.minusDays(1).atStartOfDay());
        medicine.setNextRunAt(today.atStartOfDay());
        medicines.save(medicine);
        LocalDateTime now = today.atTime(0, 5);
        reminders.dispatch(now);
        reminders.dispatch(now);
        var sent = notifications.findTop50ByRecipientOrderByCreatedAtDesc(owner);
        assertEquals(1, sent.size());
        assertEquals("Cữ 00:00, 00:01: 2 viên. Sau ăn. Thuốc còn đủ 2 ngày.", sent.getFirst().getMessage());
        assertEquals(today.plusDays(1).atStartOfDay(), medicines.findById(saved.id()).orElseThrow().getNextRunAt());

        medicine = medicines.findById(saved.id()).orElseThrow();
        medicine.setNextRunAt(today.atStartOfDay());
        medicines.save(medicine);
        service.record(owner, saved.id(), new DoseRequest(today, LocalTime.of(0, 0), Status.TAKEN));
        service.record(owner, saved.id(), new DoseRequest(today, LocalTime.of(0, 1), Status.TAKEN));
        reminders.dispatch(now);
        assertEquals(1, notifications.findTop50ByRecipientOrderByCreatedAtDesc(owner).size());
    }
}
