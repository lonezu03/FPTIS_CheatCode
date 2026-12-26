package com.fittrack.catalog;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.common.media.ImageReferences;
import com.fittrack.common.media.MediaStorageService;
import com.fittrack.nutrition.config.FoodSeeder;
import com.fittrack.nutrition.repository.FoodRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import com.fittrack.workout.config.ExerciseSeeder;
import com.fittrack.workout.entity.ExercisePreference;
import com.fittrack.workout.entity.ExercisePreferenceLevel;
import com.fittrack.workout.repository.ExercisePreferenceRepository;
import com.fittrack.workout.repository.ExerciseRepository;
import com.fittrack.workoutplan.dto.CreateWorkoutPlanRequest;
import com.fittrack.workoutplan.service.WorkoutPlanService;
import com.fittrack.workoutplan.service.WorkoutPlanTemplates;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
@Transactional
class CatalogContentIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired FoodRepository foods;
    @Autowired ExerciseRepository exercises;
    @Autowired UserRepository users;
    @Autowired ExercisePreferenceRepository preferences;
    @Autowired WorkoutPlanTemplates templates;
    @Autowired WorkoutPlanService plans;
    @Autowired FoodSeeder foodSeeder;
    @Autowired ExerciseSeeder exerciseSeeder;
    @Autowired MediaStorageService media;
    @Autowired ObjectMapper mapper;
    private MockMvc mvc;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    private User user(boolean fitness) {
        return users.save(User.builder().email(UUID.randomUUID() + "@example.com").password("encoded")
                .fullName("Catalog").role("USER").fitnessEnabled(fitness).build());
    }

    @Test
    void bundledImagesArePublicJpegsAndCanBeKeptOrRemovedByAnEditor() throws Exception {
        var urls = Stream.concat(foods.findAll().stream().map(f -> f.getImageUrl()),
                        exercises.findAll().stream().map(e -> e.getImageUrl()))
                .filter(path -> path != null && path.startsWith(ImageReferences.CATALOG_ROOT)).toList();
        assertThat(urls).hasSize(41).doesNotHaveDuplicates();
        for (String url : urls) {
            byte[] data = mvc.perform(get(url)).andExpect(status().isOk())
                    .andExpect(content().contentType("image/jpeg")).andReturn().getResponse().getContentAsByteArray();
            assertThat(ImageIO.read(new ByteArrayInputStream(data)).getWidth()).isEqualTo(640);
        }
        String path = urls.getFirst();
        assertThat(media.storeCatalog(path, path, "/api/media/foods/1", "foods", "1")).isEqualTo(path);
        assertThat(media.storeCatalog(path, "", "/api/media/foods/1", "foods", "1")).isNull();
        assertThatThrownBy(() -> media.storeNewCatalog(path, "foods", "1")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void recipeIsPerServingAndReseedingPreservesCorrectionsAndUnknowns() {
        var all = foods.findAll();
        var salmon = all.stream().filter(f -> "Cơm gạo lứt cá hồi và bông cải".equals(f.getName())).findFirst().orElseThrow();
        assertThat(salmon.getServingSizeGrams()).isEqualTo(350);
        assertThat(salmon.getCalories()).isEqualTo(425.5);
        assertThat(salmon.getProtein()).isEqualTo(28.59);
        assertThat(salmon.getPotassium()).isEqualTo(806);
        assertThat(salmon.getDataSourceName()).contains("USDA", "150g");
        assertThat(salmon.getVerified()).isFalse();
        var chia = all.stream().filter(f -> "Sữa chua Hy Lạp xoài hạt chia".equals(f.getName())).findFirst().orElseThrow();
        assertThat(chia.getSugar()).isNull();
        assertThat(chia.getFiber()).isPositive();
        salmon.setImageUrl(null);
        salmon.setCalories(420.0);
        foods.saveAndFlush(salmon);
        var squat = exercises.findAll().stream().filter(e -> "Bodyweight Squat".equals(e.getName())).findFirst().orElseThrow();
        squat.setImageUrl("https://example.com/custom.jpg");
        exercises.saveAndFlush(squat);
        foodSeeder.run();
        exerciseSeeder.run();
        assertThat(foods.count()).isEqualTo(all.size());
        assertThat(foods.findById(salmon.getId()).orElseThrow().getImageUrl()).isNull();
        assertThat(foods.findById(salmon.getId()).orElseThrow().getCalories()).isEqualTo(420);
        assertThat(exercises.findById(squat.getId()).orElseThrow().getImageUrl()).isEqualTo("https://example.com/custom.jpg");
    }

    @Test
    void templatesRequireFitnessAndCreateNothingUntilExplicitlySaved() throws Exception {
        var owner = user(true);
        var other = user(false);
        String url = "/api/workout-plans/templates";
        mvc.perform(get(url).with(authentication(new UsernamePasswordAuthenticationToken(other, null, List.of()))))
                .andExpect(status().isForbidden());
        mvc.perform(get(url).with(authentication(new UsernamePasswordAuthenticationToken(owner, null, List.of()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].days[0].exercises[0].imageUrl").isNotEmpty());
        var drafts = templates.list(owner);
        assertThat(plans.getMyPlans(owner)).isEmpty();
        assertThat(drafts).extracting(p -> p.getDays().size()).containsExactly(2, 3, 3, 4);
        for (var draft : drafts) {
            assertThat(draft.getId()).isNull();
            var request = mapper.convertValue(draft, CreateWorkoutPlanRequest.class);
            var saved = plans.createPlan(owner, request);
            assertThat(saved.getId()).isNotBlank();
            assertThat(saved.getDays()).hasSameSizeAs(draft.getDays());
            for (var day : saved.getDays()) {
                assertThat(day.getExercises()).hasSize(4);
                assertThat(day.getExercises()).allSatisfy(item -> {
                    assertThat(item.getRestSeconds()).isPositive();
                    assertThat(item.getTargetWeight()).isZero();
                    assertThat(item.getExerciseId()).isNotBlank();
                });
            }
        }
        assertThat(plans.getMyPlans(other)).isEmpty();
        assertThat(plans.getMyPlans(owner)).hasSize(4);
    }

    @Test
    void renamedExercisesKeepTheirIdentityAndExcludedOrArchivedMovesHideOnlyAffectedTemplates() {
        var owner = user(true);
        var other = user(true);
        var chair = exercises.findAll().stream().filter(e -> "Chair Sit-to-Stand".equals(e.getName())).findFirst().orElseThrow();
        chair.setName("Đứng lên từ ghế");
        exercises.saveAndFlush(chair);
        assertThat(templates.list(owner).getFirst().getDays().getFirst().getExercises().getFirst().getExerciseName())
                .isEqualTo(chair.getName());
        preferences.saveAndFlush(ExercisePreference.builder().user(owner).exercise(chair)
                .preference(ExercisePreferenceLevel.EXCLUDED).build());
        assertThat(templates.list(owner)).hasSize(3);
        assertThat(templates.list(other)).hasSize(4);
        chair.setActive(false);
        exercises.saveAndFlush(chair);
        assertThat(templates.list(other)).hasSize(3);
        chair.setActive(true);
        chair.setApprovalStatus("PENDING");
        exercises.saveAndFlush(chair);
        assertThat(templates.list(other)).hasSize(3);
    }
}
