package com.fittrack.personaltracking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.*;
public interface TrackingCheckinRepository extends JpaRepository<TrackingCheckin,String> {
 List<TrackingCheckin> findByEntryIdInAndDayBetweenOrderByDayAsc(List<String> entries,LocalDate from,LocalDate to);
 List<TrackingCheckin> findByEntryIdAndDayBetweenOrderByDayAsc(String entry,LocalDate from,LocalDate to);
 /** Most recent check-in of each entry; at most one row per entry because (entry, day) is unique. */
 @Query("select c from TrackingCheckin c where c.entryId in :entries and c.day=(select max(d.day) from TrackingCheckin d where d.entryId=c.entryId)")
 List<TrackingCheckin> findLatest(@Param("entries") Collection<String> entries);
 Optional<TrackingCheckin> findByEntryIdAndDay(String entry,LocalDate day);
}
