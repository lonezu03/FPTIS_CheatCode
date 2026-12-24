package com.fittrack.nutrition;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.nutrition.dto.*;
import com.fittrack.nutrition.entity.Food;
import com.fittrack.nutrition.entity.NutritionDayStatus;
import com.fittrack.nutrition.repository.FoodPreferenceRepository;
import com.fittrack.nutrition.repository.FoodRepository;
import com.fittrack.nutrition.service.NutritionService;
import com.fittrack.nutrition.service.WaterLogService;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class MealAndWaterIntegrationTest {

    @Autowired NutritionService nutrition;
    @Autowired WaterLogService water;
    @Autowired FoodRepository foods;
    @Autowired FoodPreferenceRepository preferences;
    @Autowired UserRepository users;
    final LocalDate day = LocalDate.of(2026, 9, 10);
    User user;
    Food rice;
    Food egg;

    @BeforeEach
    void setup() {
        user = users.save(User.builder().email("meal-" + UUID.randomUUID() + "@example.com").password("encoded")
                .fullName("Meal").healthEnabled(true).weight(60.0).build());
        rice = food("Cơm", 200);
        egg = food("Trứng", 80);
    }

    @Test
    void countsUsageOncePerFoodAndReturnsTheDayStateWithTheDiary() {
        nutrition.createMealLog(user, meal(create(rice, 1), create(egg, 2), create(rice, 1)));
        nutrition.createMealLog(user, meal(create(rice, 1)));

        assertThat(preferences.findByUserAndFoodId(user, rice.getId()).orElseThrow().getUseCount()).isEqualTo(2);
        assertThat(preferences.findByUserAndFoodId(user, egg.getId()).orElseThrow().getUseCount()).isEqualTo(1);
        var diary = nutrition.getDiary(user, day);
        assertThat(diary.getConsumed().getCalories()).isEqualTo(760);
        assertThat(diary.getStatus()).isEqualTo(NutritionDayStatus.PARTIAL);
        assertThat(nutrition.getDiary(user, day.plusDays(1)).getStatusExplicit()).isFalse();
    }

    @Test
    void anArchivedFoodStaysEditableOnlyInTheMealThatAlreadyHasIt() {
        var saved = nutrition.createMealLog(user, meal(create(rice, 1)));
        rice.setActive(false);
        egg.setActive(false);
        foods.saveAllAndFlush(List.of(rice, egg));

        assertThat(nutrition.updateMealLog(user, saved.getId(), change(rice, 2)).getTotalCalories()).isEqualTo(400);
        assertThatThrownBy(() -> nutrition.updateMealLog(user, saved.getId(), change(egg, 1)))
                .hasMessageContaining("Trứng").hasMessageContaining("ngừng sử dụng");
        assertThatThrownBy(() -> nutrition.createMealLog(user, meal(create(rice, 1))))
                .hasMessageContaining("ngừng sử dụng");
    }

    @Test
    void waterAtMidnightCountsForTheNewDayOnly() {
        var request = new WaterLogRequest();
        request.setAmountMl(250);
        request.setLoggedAt(day.plusDays(1).atStartOfDay());
        water.create(user, request);

        assertThat(water.totalByDate(user, day)).isZero();
        assertThat(water.totalByDate(user, day.plusDays(1))).isEqualTo(250);
    }

    private Food food(String name, double calories) {
        return foods.save(Food.builder().name(name).unit("1 phần").calories(calories).protein(1.0).carbs(1.0).fat(1.0)
                .active(true).approvalStatus("APPROVED").verified(false).dataSourceType("ESTIMATED").build());
    }

    private CreateMealLogRequest meal(CreateMealItemRequest... items) {
        var request = new CreateMealLogRequest();
        request.setLogDate(day);
        request.setMealType("LUNCH");
        request.setItems(List.of(items));
        return request;
    }

    private static CreateMealItemRequest create(Food food, double quantity) {
        var item = new CreateMealItemRequest();
        item.setFoodId(food.getId());
        item.setQuantity(quantity);
        return item;
    }

    private UpdateMealLogRequest change(Food food, double quantity) {
        var item = new UpdateMealItemRequest();
        item.setFoodId(food.getId());
        item.setQuantity(quantity);
        var request = new UpdateMealLogRequest();
        request.setLogDate(day);
        request.setMealType("LUNCH");
        request.setItems(List.of(item));
        return request;
    }
}
