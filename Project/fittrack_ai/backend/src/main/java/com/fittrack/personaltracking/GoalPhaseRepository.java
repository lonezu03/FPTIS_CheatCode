package com.fittrack.personaltracking;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
public interface GoalPhaseRepository extends JpaRepository<GoalPhase,String> {
 List<GoalPhase> findByGoalIdInOrderByPositionAsc(Collection<String> goals);
 void deleteByGoalId(String goal);
}
