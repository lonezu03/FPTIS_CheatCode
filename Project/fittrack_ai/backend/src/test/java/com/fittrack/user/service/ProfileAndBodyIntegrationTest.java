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
    @Autowired AdminUserService adminUsers;

    private User user() {
        return users.save(User.builder().email("profile-" + UUID.randomUUID() + "@example.com")
                .password("encoded").fullName("Hồ sơ").role("USER").healthEnabled(true).build());
    }

    @Test
    void adminStatsAndFiltersCoverEveryAccountNotOnlyOnePage() {
        String tag = "stat" + UUID.randomUUID().toString().substring(0, 8);
        var before = adminUsers.getStats();
        for (int index = 0; index < 3; index++) {
            users.save(User.builder().email(tag + index + "@example.com").password("encoded")
                    .fullName(tag).role(index == 0 ? "ADMIN" : "USER").active(index != 1).emailVerified(index != 2).build());
        }
        var after = adminUsers.getStats();
        assertEquals(before.total() + 3, after.total());
        assertEquals(before.active() + 2, after.active());
        assertEquals(before.admins() + 1, after.admins());
        assertEquals(before.unverified() + 1, after.unverified());

        assertEquals(3, adminUsers.getUsersPage(tag, "", 0, 1).totalElements());
        assertEquals(tag + "1@example.com", adminUsers.getUsersPage(tag, "locked", 0, 20).content().getFirst().email());
        assertEquals(tag + "2@example.com", adminUsers.getUsersPage(tag, "UNVERIFIED", 0, 20).content().getFirst().email());
        assertEquals(1, adminUsers.getUsersPage(tag, "ADMIN", 0, 20).totalElements());
        assertThrows(IllegalArgumentException.class, () -> adminUsers.getUsersPage(tag, "x' or 1=1", 0, 20));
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
