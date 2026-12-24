package com.fittrack.user.service;

import com.fittrack.user.dto.UpdateUserProfileRequest;
import com.fittrack.user.dto.UserProfileResponse;
import com.fittrack.user.entity.User;
import com.fittrack.user.mapper.UserMapper;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.Objects;
import org.springframework.transaction.annotation.Transactional;
import com.fittrack.common.exception.ResourceNotFoundException;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;

    public UserProfileResponse getProfile(User user) {
        return userMapper.toProfileResponse(user);
    }

    @Transactional
    public UserProfileResponse updateProfile(User currentUser, UpdateUserProfileRequest request) {
        // The signed-in user object was read before this request; saving it whole could undo a newer change
        // made elsewhere, such as an account being locked or a permission being removed.
        User user = userRepository.findByIdForUpdate(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        validate(request);
        // A calorie target accepted from the weekly coach was tuned for the old plan. Keeping it would make a new
        // goal or activity level look saved while the targets never move.
        if (!Objects.equals(user.getGoal(), request.getGoal())
                || !Objects.equals(user.getActivityLevel(), request.getActivityLevel())) {
            user.setCalorieTargetOverride(null);
            user.setProteinTargetOverride(null);
        }
        if (request.getFullName() != null) user.setFullName(request.getFullName().trim());
        user.setGender(request.getGender());
        user.setAge(request.getAge());
        user.setHeight(request.getHeight());
        user.setWeight(request.getWeight());
        user.setGoal(request.getGoal());
        user.setActivityLevel(request.getActivityLevel());
        if (request.getEmailNotificationsEnabled() != null) {
            user.setEmailNotificationsEnabled(request.getEmailNotificationsEnabled());
        }

        return userMapper.toProfileResponse(user);
    }

    private void validate(UpdateUserProfileRequest request) {
        if (request.getFullName() != null && request.getFullName().isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập họ và tên");
        }
        range("Tuổi", request.getAge(), 5, 120);
        range("Chiều cao", request.getHeight(), 80, 260);
        range("Cân nặng", request.getWeight(), 20, 500);
    }

    private void range(String label, Number value, int min, int max) {
        if (value != null && !(value.doubleValue() >= min && value.doubleValue() <= max)) {
            throw new IllegalArgumentException(label + " phải từ " + min + " đến " + max);
        }
    }
}

