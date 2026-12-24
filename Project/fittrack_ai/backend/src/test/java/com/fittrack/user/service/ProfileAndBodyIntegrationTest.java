package com.fittrack.user.service;

import com.fittrack.FittrackBackendApplication;
import com.fittrack.bodytracking.dto.CreateBodyMeasurementRequest;
import com.fittrack.bodytracking.service.BodyMeasurementService;
import com.fittrack.user.dto.UpdateUserProfileRequest;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = FittrackBackendApplication.class)
@ActiveProfiles("test")
class ProfileAndBodyIntegrationTest {
    @Autowired UserService userService;
    @Autowired BodyMeasurementService bodyService;
    @Autowired UserRepository users;

    private User user() {
        return users.save(User.builder().email("profile-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Hồ sơ").role("USER").healthEnabled(true).build());
    }

    @Test
    void savingTheProfileDoesNotUndoANewerAdminChange() {
        User signedIn = user();
        User locked = users.findById(signedIn.getId()).orElseThrow();
        locked.setActive(false);
        locked.setHealthEnabled(false);
        users.save(locked);

        var request = new UpdateUserProfileRequest();
        request.setFullName("Tên mới");
        request.setWeight(66.5);
        userService.updateProfile(signedIn, request);

        User stored = users.findById(signedIn.getId()).orElseThrow();
        assertEquals("Tên mới", stored.getFullName());
        assertEquals(66.5, stored.getWeight());
        assertFalse(stored.getActive());
        assertFalse(stored.getHealthEnabled());
    }

    @Test
    void changingTheGoalReplacesATargetTunedForTheOldOne() {
        User user = user();
        user.setGoal("CUT");
        user.setActivityLevel("LIGHT");
        user.setCalorieTargetOverride(1500.0);
        users.save(user);
        var request = new UpdateUserProfileRequest();
        request.setGoal("CUT");
        request.setActivityLevel("LIGHT");
        assertEquals(1500.0, userService.updateProfile(user, request).getTargetCalories());
        request.setGoal("LEAN_BULK");
        assertTrue(userService.updateProfile(user, request).getTargetCalories() > 1700);
        request.setAge(-1);
        assertThrows(IllegalArgumentException.class, () -> userService.updateProfile(user, request));
    }

    @Test
    void bodyMeasurementKeepsMissingValuesAndRejectsImpossibleOnes() {
        User user = user();
        var request = new CreateBodyMeasurementRequest();
        request.setRecordDate(LocalDate.now());
        assertThrows(IllegalArgumentException.class, () -> bodyService.create(user, request));
        request.setWeight(-3.0);
        assertThrows(IllegalArgumentException.class, () -> bodyService.create(user, request));
        request.setWeight(65.0);
        assertNull(bodyService.create(user, request).getWaist());
        request.setRecordDate(LocalDate.now().plusDays(5));
        assertThrows(IllegalArgumentException.class, () -> bodyService.create(user, request));
        assertEquals(1, bodyService.getMyMeasurements(user).size());
    }
}
