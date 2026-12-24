package com.fittrack.nutrition.service;

import com.fittrack.nutrition.entity.Food;
import com.fittrack.nutrition.entity.FoodPreference;
import com.fittrack.nutrition.repository.FoodPreferenceRepository;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FoodUsageService {
    private final FoodPreferenceRepository repository;

    public void record(User user, List<Food> foods) {
        LocalDateTime now = LocalDateTime.now();
        if (foods.isEmpty()) return;
        Set<Food> distinct = new LinkedHashSet<>(foods);
        Map<String, FoodPreference> known = repository
                .findByUserAndFoodIdIn(user, distinct.stream().map(Food::getId).toList()).stream()
                .collect(Collectors.toMap(value -> value.getFood().getId(), value -> value));
        for (Food food : distinct) {
            FoodPreference preference = known.getOrDefault(food.getId(), FoodPreference.builder()
                    .user(user)
                    .food(food)
                    .build());
            preference.setUseCount((preference.getUseCount() == null ? 0 : preference.getUseCount()) + 1);
            preference.setLastUsedAt(now);
            repository.save(preference);
        }
    }
}
