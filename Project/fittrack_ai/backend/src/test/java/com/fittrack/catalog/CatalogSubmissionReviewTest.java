package com.fittrack.catalog;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.common.dto.CatalogReviewRequest;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.nutrition.dto.CreateFoodRequest;
import com.fittrack.nutrition.service.FoodService;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import com.fittrack.workout.dto.CreateExerciseRequest;
import com.fittrack.workout.service.ExerciseService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Deliberately not transactional: requests run without an open session outside the services. */
@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class CatalogSubmissionReviewTest {

    @Autowired FoodService foods;
    @Autowired ExerciseService exercises;
    @Autowired UserRepository users;
    @Autowired LunchNotificationRepository notifications;

    @Test
    void anApprovedMemberSubmissionNotifiesItsAuthorAndKeepsTheCatalogsReadable() {
        User member = users.save(User.builder().email("author-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Người gửi").emailNotificationsEnabled(false).build());
        var foodRequest = new CreateFoodRequest();
        foodRequest.setName("Món thành viên gửi " + UUID.randomUUID());
        foodRequest.setUnit("1 phần");
        var exerciseRequest = new CreateExerciseRequest();
        exerciseRequest.setName("Bài thành viên gửi " + UUID.randomUUID());
        exerciseRequest.setMuscleGroup("Ngực");
        exerciseRequest.setEquipment("Tạ đơn");

        var food = foods.createSuggestion(member, foodRequest);
        var exercise = exercises.createSuggestion(member, exerciseRequest);
        assertThat(foods.review(food.getId(), approve()).getActive()).isTrue();
        assertThat(exercises.review(exercise.getId(), approve()).getActive()).isTrue();

        assertThat(notifications.findTop50ByRecipientOrderByCreatedAtDesc(member))
                .extracting("title").containsExactlyInAnyOrder("Kết quả duyệt món ăn", "Kết quả duyệt bài tập");
        assertThat(foods.getFoods("", false)).filteredOn(f -> f.getId().equals(food.getId()))
                .extracting("submittedByName").containsExactly("Người gửi");
        assertThat(foods.getFoodsPage(foodRequest.getName(), false, 0, 20).content()).hasSize(1);
        assertThat(foods.getActiveFood(food.getId()).getName()).isEqualTo(foodRequest.getName());
        assertThat(exercises.getExercises("", false)).filteredOn(e -> e.getId().equals(exercise.getId())).hasSize(1);
        assertThat(exercises.getExercisesPage(exerciseRequest.getName(), false, 0, 20).content()).hasSize(1);

        // The shared H2 database outlives this test, so the catalog goes back to its previous content.
        foods.softDelete(food.getId());
        exercises.softDelete(exercise.getId());
    }

    private static CatalogReviewRequest approve() {
        return new CatalogReviewRequest("APPROVED", null);
    }
}
