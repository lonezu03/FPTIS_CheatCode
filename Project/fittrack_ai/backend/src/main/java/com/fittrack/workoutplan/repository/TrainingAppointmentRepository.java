package com.fittrack.workoutplan.repository;
import com.fittrack.workoutplan.entity.TrainingAppointment;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.time.*;
import java.util.*;
public interface TrainingAppointmentRepository extends JpaRepository<TrainingAppointment,String> {
 List<TrainingAppointment> findByUserAndStartAtGreaterThanEqualAndStartAtLessThanOrderByStartAtAsc(User user, LocalDateTime from,LocalDateTime to);
 List<TrainingAppointment> findByUserAndCycleIdOrderByStartAtAsc(User user,String cycleId);
 @Query("select a.cycleId as cycleId,a.weekNumber as week,count(a) as planned,count(a.completedSessionId) as completed from TrainingAppointment a where a.user=:user and a.cycleId in :ids group by a.cycleId,a.weekNumber")
 List<CycleWeekCount> countByCycle(@Param("user") User user,@Param("ids") java.util.Collection<String> ids);
 interface CycleWeekCount {String getCycleId();Integer getWeek();long getPlanned();long getCompleted();}
 @Query("select a from TrainingAppointment a join fetch a.user where a.completedSessionId is null and a.startAt>:from and a.startAt<=:to")
 List<TrainingAppointment> findOpenBetween(@Param("from") LocalDateTime from,@Param("to") LocalDateTime to);
 Optional<TrainingAppointment> findByIdAndUser(String id,User user);
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select a from TrainingAppointment a where a.id=:id and a.user=:user")
 Optional<TrainingAppointment> lockOwned(@Param("id") String id,@Param("user") User user);
}
