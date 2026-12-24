package com.fittrack.workout.service;

import com.fittrack.workout.dto.CreateExerciseRequest;
import com.fittrack.workout.dto.ExerciseResponse;
import com.fittrack.workout.dto.UpdateExerciseRequest;
import com.fittrack.workout.entity.Exercise;
import com.fittrack.workout.mapper.WorkoutMapper;
import com.fittrack.workout.repository.ExerciseRepository;
import com.fittrack.common.media.ImageReferences;
import com.fittrack.common.media.MediaStorageService;
import com.fittrack.common.dto.CatalogReviewRequest;
import com.fittrack.lunch.service.LunchNotificationService;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import com.fittrack.common.dto.PageResponse;

import java.util.List;
import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ExerciseService {

    private final ExerciseRepository exerciseRepository;
    private final WorkoutMapper workoutMapper;
    private final LunchNotificationService notificationService;
    private final MediaStorageService mediaStorageService;

    public java.util.Map<String, List<String>> facets() {
        return java.util.Map.of("muscleGroups", exerciseRepository.muscleGroups(), "equipment", exerciseRepository.equipment());
    }

    public List<ExerciseResponse> getExercises(String keyword, Boolean includeInactive) {
        boolean showInactive = Boolean.TRUE.equals(includeInactive);

        List<Exercise> exercises;

        if (showInactive) {
            if (keyword == null || keyword.isBlank()) {
                exercises = exerciseRepository.findAllByOrderByNameAsc();
            } else {
                exercises = exerciseRepository.findByNameContainingIgnoreCaseOrderByNameAsc(keyword);
            }
        } else {
            if (keyword == null || keyword.isBlank()) {
                exercises = exerciseRepository.findByActiveTrueOrderByNameAsc();
            } else {
                exercises = exerciseRepository.findByActiveTrueAndNameContainingIgnoreCaseOrderByNameAsc(keyword);
            }
        }

        return workoutMapper.toExerciseResponseList(exercises.stream()
                .filter(value -> showInactive || "APPROVED".equals(value.getApprovalStatus())).toList());
    }

    @Transactional
    public ExerciseResponse create(CreateExerciseRequest request) {
        Exercise exercise = Exercise.builder()
                .name(request.getName())
                .muscleGroup(com.fittrack.common.catalog.CatalogText.muscle(request.getMuscleGroup()))
                .equipment(com.fittrack.common.catalog.CatalogText.equipment(request.getEquipment()))
                .description(request.getDescription())
                .imageUrl(mediaStorageService.storeNewCatalog(
                        request.getImageUrl(), "exercises", UUID.randomUUID().toString()
                ))
                .custom(true)
                .active(true)
                .approvalStatus("APPROVED")
                .build();

        Exercise saved = exerciseRepository.save(exercise);

        return workoutMapper.toExerciseResponse(saved);
    }

    public PageResponse<ExerciseResponse> getExercisesPage(
            String keyword,
            boolean includeInactive,
            int page,
            int size
    ) {
        return getExercisesPage(keyword, includeInactive, page, size, null, null);
    }

    public PageResponse<ExerciseResponse> getExercisesPage(String keyword, boolean includeInactive,
            int page, int size, String muscleGroup, String equipment) {
        org.springframework.data.jpa.domain.Specification<Exercise> spec = com.fittrack.common.catalog.CatalogText.search(keyword, includeInactive);
        if (muscleGroup != null && !muscleGroup.isBlank()) spec = spec.and((root, query, cb) -> cb.equal(root.get("muscleGroup"), muscleGroup));
        if (equipment != null && !equipment.isBlank()) spec = spec.and((root, query, cb) -> cb.equal(root.get("equipment"), equipment));
        var result = exerciseRepository.findAll(spec,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), org.springframework.data.domain.Sort.by("name").and(org.springframework.data.domain.Sort.by("id"))))
                .map(workoutMapper::toExerciseResponse);
        return PageResponse.from(result);
    }

    @Transactional
    public ExerciseResponse createSuggestion(
            User user,
            CreateExerciseRequest request
    ) {
        Exercise exercise = Exercise.builder()
                .name(request.getName().trim())
                .muscleGroup(com.fittrack.common.catalog.CatalogText.muscle(request.getMuscleGroup()))
                .equipment(com.fittrack.common.catalog.CatalogText.equipment(request.getEquipment()))
                .description(request.getDescription())
                .imageUrl(mediaStorageService.storeNewCatalog(
                        request.getImageUrl(), "exercises", UUID.randomUUID().toString()
                ))
                .custom(true)
                .active(false)
                .approvalStatus("PENDING")
                .submittedBy(user)
                .build();
        Exercise saved = exerciseRepository.save(exercise);
        notificationService.notifyAdmins(
                "CATALOG_SUBMISSION",
                "Có bài tập mới chờ duyệt",
                user.getFullName() + " đã gửi bài tập " + saved.getName(),
                "EXERCISE",
                saved.getId()
        );
        return workoutMapper.toExerciseResponse(saved);
    }

    public List<ExerciseResponse> getMySubmissions(User user) {
        return workoutMapper.toExerciseResponseList(
                exerciseRepository.findBySubmittedByOrderByCreatedAtDesc(user)
        );
    }

    @Transactional
    public ExerciseResponse review(
            String id,
            CatalogReviewRequest request
    ) {
        Exercise exercise = exerciseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Không tìm thấy bài tập"
                ));
        if (!"PENDING".equals(exercise.getApprovalStatus())) {
            throw new IllegalArgumentException(
                    "Bài tập này đã được xử lý trước đó"
            );
        }
        exercise.setApprovalStatus(request.status());
        exercise.setAdminNote(
                request.note() == null ? null : request.note().trim()
        );
        exercise.setReviewedAt(LocalDateTime.now());
        exercise.setActive("APPROVED".equals(request.status()));
        Exercise saved = exerciseRepository.save(exercise);
        if (saved.getSubmittedBy() != null) {
            notificationService.notifyUser(
                    saved.getSubmittedBy(),
                    "CATALOG_REVIEW",
                    "Kết quả duyệt bài tập",
                    "Bài tập " + saved.getName() + " đã "
                            + ("APPROVED".equals(request.status())
                            ? "được duyệt"
                            : "bị từ chối"),
                    "EXERCISE",
                    saved.getId()
            );
        }
        return workoutMapper.toExerciseResponse(saved);
    }

    @Transactional
    public ExerciseResponse update(String id, UpdateExerciseRequest request) {
        Exercise exercise = exerciseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài tập"));

        exercise.setName(request.getName());
        exercise.setMuscleGroup(com.fittrack.common.catalog.CatalogText.muscle(request.getMuscleGroup()));
        exercise.setEquipment(com.fittrack.common.catalog.CatalogText.equipment(request.getEquipment()));
        exercise.setDescription(request.getDescription());
        exercise.setImageUrl(mediaStorageService.storeCatalog(
                exercise.getImageUrl(),
                request.getImageUrl(),
                ImageReferences.exercisePath(exercise.getId()),
                "exercises",
                exercise.getId()
        ));

        Exercise saved = exerciseRepository.save(exercise);

        return workoutMapper.toExerciseResponse(saved);
    }

    @Transactional
    public void softDelete(String id) {
        Exercise exercise = exerciseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài tập"));

        exercise.setActive(false);

        exerciseRepository.save(exercise);
    }

    @Transactional
    public ExerciseResponse restore(String id) {
        Exercise exercise = exerciseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài tập"));

        if (!"APPROVED".equals(exercise.getApprovalStatus())) throw new IllegalArgumentException("Chỉ khôi phục bài tập đã được duyệt");
        exercise.setActive(true);

        Exercise saved = exerciseRepository.save(exercise);

        return workoutMapper.toExerciseResponse(saved);
    }
}

