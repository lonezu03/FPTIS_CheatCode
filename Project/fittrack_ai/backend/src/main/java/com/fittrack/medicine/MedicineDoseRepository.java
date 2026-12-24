package com.fittrack.medicine;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MedicineDoseRepository extends JpaRepository<MedicineDose, String> {
    @Query("select dose from MedicineDose dose where dose.medicine.user.id = :userId and dose.doseDate between :from and :to")
    List<MedicineDose> findForUser(String userId, LocalDate from, LocalDate to);

    @Query("select dose from MedicineDose dose where dose.medicine.id in :medicineIds and dose.doseDate = :date")
    List<MedicineDose> findForDay(Collection<String> medicineIds, LocalDate date);

    Optional<MedicineDose> findByMedicineIdAndDoseDateAndDoseTime(String medicineId, LocalDate date, LocalTime time);
}
