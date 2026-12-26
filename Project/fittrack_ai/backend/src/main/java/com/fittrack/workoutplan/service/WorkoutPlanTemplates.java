package com.fittrack.workoutplan.service;

import com.fittrack.common.media.ImageReferences;
import com.fittrack.user.entity.User;
import com.fittrack.workout.config.ExerciseSeeder;
import com.fittrack.workout.entity.Exercise;
import com.fittrack.workout.entity.ExercisePreferenceLevel;
import com.fittrack.workout.repository.ExerciseRepository;
import com.fittrack.workoutplan.dto.WorkoutPlanDayResponse;
import com.fittrack.workoutplan.dto.WorkoutPlanExerciseResponse;
import com.fittrack.workoutplan.dto.WorkoutPlanResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Read-only drafts. Only the normal create-plan endpoint makes a personal copy. */
@Service
@RequiredArgsConstructor
public class WorkoutPlanTemplates {
    private final ExerciseRepository exercises;

    private record Move(String key, int sets, int reps, int rest, String note) {}
    private record Day(String name, List<Move> moves) {}
    private record Plan(String name, String description, List<Day> days) {}

    private static Move move(String name, int sets, int reps, int rest) {
        return move(name, sets, reps, rest, "");
    }

    private static Move move(String name, int sets, int reps, int rest, String note) {
        return new Move(ExerciseSeeder.seedKey(name), sets, reps, rest, note);
    }

    private static Day day(String name, Move... moves) {
        return new Day(name, List.of(moves));
    }

    private static final String EACH_SIDE = "Số lần tính cho mỗi bên. Tập đều cả hai bên trước khi nghỉ.";
    private static final List<Plan> PLANS = List.of(
            new Plan("Làm quen tại nhà", "2 buổi mỗi tuần, cách nhau ít nhất một ngày. Chuẩn bị ghế chắc, tường và thảm. Bắt đầu với một hiệp nếu cần.", List.of(
                    day("Buổi A · Chân và thân trên",
                            move("Chair Sit-to-Stand", 2, 8, 60),
                            move("Wall Push-Up", 2, 8, 60),
                            move("Standing Side Leg Raise", 2, 6, 45, EACH_SIDE),
                            move("Supported Calf Raise", 2, 10, 45)),
                    day("Buổi B · Giữ thăng bằng và ổn định thân",
                            move("Chair Sit-to-Stand", 2, 8, 60),
                            move("Wall Push-Up", 2, 8, 60),
                            move("Glute Bridge", 2, 10, 60),
                            move("Bird Dog", 2, 5, 45, EACH_SIDE)))),
            new Plan("Không tạ với thảm tập", "3 buổi cách ngày, tập với trọng lượng cơ thể. Có thể đổi chống đẩy quỳ gối sang chống đẩy tường.", List.of(
                    day("Buổi A · Đùi và ngực",
                            move("Bodyweight Squat", 3, 10, 75),
                            move("Knee Push-Up", 3, 8, 75),
                            move("Glute Bridge", 2, 12, 60),
                            move("Bird Dog", 2, 6, 45, EACH_SIDE)),
                    day("Buổi B · Kiểm soát từng bên",
                            move("Bodyweight Reverse Lunge", 2, 8, 75, EACH_SIDE),
                            move("Wall Push-Up", 2, 12, 60),
                            move("Glute Bridge", 3, 10, 60),
                            move("Bird Dog", 2, 8, 45, EACH_SIDE)),
                    day("Buổi C · Phối hợp toàn thân",
                            move("Knee Push-Up", 3, 8, 75),
                            move("Bodyweight Squat", 2, 12, 75),
                            move("Bodyweight Reverse Lunge", 2, 6, 75, EACH_SIDE),
                            move("Bird Dog", 2, 6, 45, EACH_SIDE)))),
            new Plan("Toàn thân với tạ đơn", "3 buổi cách ngày với một đôi tạ và thảm. Chọn tạ nhẹ để cuối mỗi hiệp vẫn có thể thực hiện thêm khoảng 2 lần đúng kỹ thuật.", List.of(
                    day("Buổi A · Ngồi xổm, đẩy và kéo",
                            move("Dumbbell Squat", 3, 10, 90),
                            move("Dumbbell Floor Press", 3, 8, 90),
                            move("Dumbbell Bent-Over Row", 3, 10, 90),
                            move("Bird Dog", 2, 6, 45, EACH_SIDE)),
                    day("Buổi B · Chuỗi cơ sau và tay",
                            move("Dumbbell Romanian Deadlift", 3, 8, 90),
                            move("Knee Push-Up", 2, 10, 75),
                            move("Dumbbell Lateral Raise", 2, 12, 60),
                            move("Dumbbell Hammer Curl", 2, 10, 60)),
                    day("Buổi C · Chân và thân trên",
                            move("Bodyweight Reverse Lunge", 3, 8, 90, EACH_SIDE),
                            move("Dumbbell Bent-Over Row", 3, 10, 90),
                            move("Dumbbell Floor Press", 3, 10, 90),
                            move("Glute Bridge", 2, 12, 60)))),
            new Plan("Thân trên và thân dưới tại gym", "4 buổi với máy và tạ đơn, gợi ý thứ 2, 3, 5 và 6. Chỉnh ghế và chọn mức tạ phù hợp trước khi tập.", List.of(
                    day("Thân trên A · Ngực và lưng",
                            move("Chest Press Machine", 3, 10, 90),
                            move("Lat Pulldown", 3, 10, 90),
                            move("Seated Cable Row", 2, 12, 75),
                            move("Dumbbell Hammer Curl", 2, 10, 60)),
                    day("Thân dưới A · Đùi và bắp chân",
                            move("Leg Press Machine", 3, 10, 120),
                            move("Seated Leg Curl Machine", 3, 10, 90),
                            move("Supported Calf Raise", 3, 12, 60),
                            move("Bird Dog", 2, 8, 60, EACH_SIDE)),
                    day("Thân trên B · Vai và tay sau",
                            move("Shoulder Press Machine", 3, 8, 90),
                            move("Dumbbell Bent-Over Row", 3, 10, 90),
                            move("Dumbbell Floor Press", 2, 10, 90),
                            move("Triceps Pushdown", 2, 12, 60)),
                    day("Thân dưới B · Mông và đùi sau",
                            move("Dumbbell Romanian Deadlift", 3, 8, 120),
                            move("Dumbbell Squat", 3, 10, 90),
                            move("Hip Thrust Machine", 2, 10, 90),
                            move("Ab Crunch Machine", 2, 12, 60))))
    );

    @Transactional(readOnly = true)
    public List<WorkoutPlanResponse> list(User user) {
        var keys = PLANS.stream().flatMap(plan -> plan.days().stream())
                .flatMap(day -> day.moves().stream()).map(Move::key).collect(Collectors.toSet());
        var available = exercises.findForTemplates(keys, user, ExercisePreferenceLevel.EXCLUDED).stream()
                .collect(Collectors.toMap(Exercise::getSeedKey, Function.identity()));
        // A partial plan could omit an entire movement pattern. Only offer intact templates.
        return PLANS.stream().filter(plan -> plan.days().stream()
                        .flatMap(day -> day.moves().stream()).allMatch(move -> available.containsKey(move.key())))
                .map(plan -> {
                    List<WorkoutPlanDayResponse> days = new ArrayList<>();
                    for (Day day : plan.days()) {
                        List<WorkoutPlanExerciseResponse> items = new ArrayList<>();
                        for (Move move : day.moves()) {
                            Exercise exercise = available.get(move.key());
                            items.add(WorkoutPlanExerciseResponse.builder()
                                    .exerciseId(exercise.getId()).exerciseName(exercise.getName())
                                    .equipment(exercise.getEquipment()).muscleGroup(exercise.getMuscleGroup())
                                    .description(exercise.getDescription())
                                    .imageUrl(ImageReferences.responseUrl(exercise.getImageUrl(),
                                            ImageReferences.exercisePath(exercise.getId())))
                                    .exerciseOrder(items.size() + 1).targetSets(move.sets()).targetReps(move.reps())
                                    .minReps(move.reps()).maxReps(move.reps()).targetRir(2).targetWeight(0.0)
                                    .restSeconds(move.rest()).coachingNote(move.note()).build());
                        }
                        days.add(WorkoutPlanDayResponse.builder().name(day.name()).dayOrder(days.size() + 1)
                                .exercises(items).build());
                    }
                    return WorkoutPlanResponse.builder().name(plan.name()).description(plan.description()).days(days).build();
                }).toList();
    }
}
