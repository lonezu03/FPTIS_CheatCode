package com.fittrack.nutrition.config;

import com.fittrack.common.media.ImageReferences;
import com.fittrack.nutrition.entity.Food;
import com.fittrack.nutrition.repository.FoodRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class FoodSeeder implements CommandLineRunner {

    private final FoodRepository foodRepository;

    @Override
    public void run(String... args) {
        List<Food> all = foodRepository.findAll();
        all.stream().filter(value -> value.getSearchText() == null).forEach(value -> {
            value.refreshSearchText();
            foodRepository.save(value);
        });
        Map<String, Food> bySeed = all.stream().filter(value -> value.getSeedKey() != null)
                .collect(Collectors.toMap(Food::getSeedKey, Function.identity(), (a, b) -> a));
        Map<String, Food> existingFoods = all.stream()
                .filter(food -> food.getSubmittedBy() == null)
                .filter(food -> !Boolean.TRUE.equals(food.getCustom()))
                .collect(Collectors.toMap(
                        food -> normalizeName(food.getName()),
                        Function.identity(),
                        (first, ignored) -> first
                ));

        List<Food> foods = FOODS.stream()
                .map(seed -> {
                    String seedKey = "food:" + java.util.UUID.nameUUIDFromBytes(normalizeName(seed.name()).getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    if (bySeed.containsKey(seedKey)) return null;
                    Food legacy = existingFoods.get(normalizeName(seed.name()));
                    if (legacy != null) {
                        legacy.setSeedKey(seedKey);
                        return legacy;
                    }
                    Food food = existingFoods.getOrDefault(normalizeName(seed.name()), Food.builder().name(seed.name()).build());
                    food.setSeedKey(seedKey);
                    food.setCalories(seed.calories());
                    food.setProtein(seed.protein());
                    food.setCarbs(seed.carbs());
                    food.setFat(seed.fat());
                    food.setUnit(seed.unit());
                    food.setCustom(false);
                    food.setActive(true);
                    if (seed.image() != null) food.setImageUrl(ImageReferences.CATALOG_ROOT + seed.image() + ".jpg");
                    food.setDataSourceName(seed.source());
                    applyNutritionDetails(food, seed.details());

                    return food;
                })
                .filter(java.util.Objects::nonNull).toList();

        foodRepository.saveAll(foods);
    }

    private static String normalizeName(String name) {
        return name == null ? "" : name.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private void applyNutritionDetails(Food food, NutritionDetails details) {
        if (details == null) return;
        if (food.getFiber() == null) food.setFiber(details.fiber());
        if (food.getSugar() == null) food.setSugar(details.sugar());
        if (food.getSodium() == null) food.setSodium(details.sodium());
        if (food.getPotassium() == null) food.setPotassium(details.potassium());
        if (food.getCalcium() == null) food.setCalcium(details.calcium());
        if (food.getIron() == null) food.setIron(details.iron());
        if (food.getVitaminC() == null) food.setVitaminC(details.vitaminC());
        if (food.getWater() == null) food.setWater(details.water());
        if (food.getServingSizeGrams() == null) food.setServingSizeGrams(details.servingSizeGrams());
        if (food.getDataSourceName() == null || food.getDataSourceName().isBlank()) {
            food.setDataSourceType("ESTIMATED");
            food.setDataSourceName("FitTrack curated estimate; ưu tiên nhãn sản phẩm khi có");
            food.setVerified(false);
        }
    }

    private record SeedFood(String name, String unit, Double calories, Double protein, Double carbs, Double fat,
                            NutritionDetails details, String source, String image) {
        SeedFood(String name, String unit, Double calories, Double protein, Double carbs, Double fat) {
            this(name, unit, calories, protein, carbs, fat, DETAILS.get(normalizeName(name)), null, null);
        }
    }

    private record NutritionDetails(Double fiber, Double sugar, Double sodium, Double potassium,
                                    Double calcium, Double iron, Double vitaminC, Double water,
                                    Double servingSizeGrams) {
    }

    private static final Map<String, NutritionDetails> DETAILS = Map.ofEntries(
            Map.entry("cơm trắng chín", new NutritionDetails(0.4, 0.1, 1.0, 35.0, 10.0, 0.2, 0.0, 68.4, 100.0)),
            Map.entry("cơm gạo lứt chín", new NutritionDetails(1.8, 0.4, 5.0, 43.0, 10.0, 0.4, 0.0, 73.0, 100.0)),
            Map.entry("khoai lang luộc", new NutritionDetails(3.0, 4.2, 55.0, 337.0, 30.0, 0.6, 2.4, 77.0, 100.0)),
            Map.entry("khoai tây luộc", new NutritionDetails(1.8, 0.9, 4.0, 379.0, 5.0, 0.3, 7.4, 77.0, 100.0)),
            Map.entry("yến mạch cán dẹt", new NutritionDetails(10.6, 0.9, 2.0, 429.0, 54.0, 4.7, 0.0, 8.2, 100.0)),
            Map.entry("ức gà không da chín", new NutritionDetails(0.0, 0.0, 74.0, 256.0, 15.0, 1.0, 0.0, 65.0, 100.0)),
            Map.entry("cá hồi chín", new NutritionDetails(0.0, 0.0, 59.0, 363.0, 9.0, 0.3, 0.0, 59.0, 100.0)),
            Map.entry("cá ngừ chín", new NutritionDetails(0.0, 0.0, 47.0, 522.0, 37.0, 1.0, 0.0, 68.0, 100.0)),
            Map.entry("tôm luộc", new NutritionDetails(0.0, 0.0, 111.0, 259.0, 70.0, 0.5, 0.0, 75.0, 100.0)),
            Map.entry("trứng gà", new NutritionDetails(0.0, 0.2, 62.0, 63.0, 28.0, 0.9, 0.0, 38.0, 50.0)),
            Map.entry("đậu hũ trắng", new NutritionDetails(0.3, 0.6, 7.0, 121.0, 350.0, 5.4, 0.0, 85.0, 100.0)),
            Map.entry("đậu phộng rang", new NutritionDetails(8.5, 4.7, 18.0, 705.0, 92.0, 4.6, 0.0, 6.5, 100.0)),
            Map.entry("bông cải xanh luộc", new NutritionDetails(3.3, 1.4, 41.0, 293.0, 40.0, 0.7, 64.9, 89.3, 100.0)),
            Map.entry("cà rốt luộc", new NutritionDetails(3.0, 3.5, 58.0, 235.0, 30.0, 0.3, 3.6, 90.0, 100.0)),
            Map.entry("dưa leo", new NutritionDetails(0.5, 1.7, 2.0, 147.0, 16.0, 0.3, 2.8, 95.2, 100.0)),
            Map.entry("cà chua", new NutritionDetails(1.2, 2.6, 5.0, 237.0, 10.0, 0.3, 13.7, 94.5, 100.0)),
            Map.entry("chuối", new NutritionDetails(2.6, 12.2, 1.0, 358.0, 5.0, 0.3, 8.7, 74.9, 100.0)),
            Map.entry("táo", new NutritionDetails(2.4, 10.4, 1.0, 107.0, 6.0, 0.1, 4.6, 85.6, 100.0)),
            Map.entry("cam", new NutritionDetails(2.4, 9.4, 0.0, 181.0, 40.0, 0.1, 53.2, 86.8, 100.0)),
            Map.entry("bơ", new NutritionDetails(6.7, 0.7, 7.0, 485.0, 12.0, 0.6, 10.0, 73.2, 100.0)),
            Map.entry("sữa tươi không đường", new NutritionDetails(0.0, 4.8, 43.0, 150.0, 113.0, 0.03, 0.0, 88.0, 100.0)),
            Map.entry("sữa chua không đường", new NutritionDetails(0.0, 4.7, 46.0, 155.0, 121.0, 0.1, 0.5, 87.9, 100.0)),
            Map.entry("sữa chua Hy Lạp", new NutritionDetails(0.0, 3.2, 36.0, 141.0, 110.0, 0.1, 0.0, 85.0, 100.0))
    );

    private static final List<SeedFood> FOODS = List.of(
            // Per edible serving. See docs/CATALOG_CONTENT.md for FDC IDs and recipe weights.
            new SeedFood("Cơm gạo lứt cá hồi và bông cải", "1 đĩa (350g)", 425.5, 28.59, 45.55, 14.22,
                    new NutritionDetails(5.7, 1.75, 108.0, 806.0, 59.5, 1.85, 68.6, 259.41, 350.0),
                    "USDA SR Legacy · cơm lứt 150g, cá hồi nướng 100g, bông cải luộc 100g. Chưa tính dầu, sốt hoặc gia vị thêm.", "brown-rice-salmon"),
            new SeedFood("Cơm gà nướng với bắp và dưa leo", "1 đĩa (370g)", 426.6, 37.49, 57.02, 4.96,
                    new NutritionDetails(2.34, 3.8, 77.3, 527.5, 41.4, 1.78, 4.98, 269.1, 370.0),
                    "USDA SR Legacy · cơm trắng 150g, ức gà nướng 100g, bắp luộc 60g, dưa leo 60g. Chưa tính dầu, sốt hoặc gia vị thêm.", "corn-chicken-rice"),
            new SeedFood("Bún tôm luộc rau sống", "1 tô (370g)", 305.7, 24.51, 45.62, 2.04,
                    new NutritionDetails(3.21, 2.62, 915.6, 406.5, 120.6, 1.09, 6.85, 294.61, 370.0),
                    "USDA SR Legacy · bún chín 160g, tôm luộc 90g, xà lách 40g, dưa leo 50g, cà rốt 30g. Chưa tính dầu, sốt hoặc gia vị thêm.", "shrimp-noodles"),
            new SeedFood("Salad khoai lang trứng luộc", "1 đĩa (350g)", 289.0, 16.31, 31.49, 11.1,
                    new NutritionDetails(5.35, 11.48, 199.1, 836.4, 136.1, 3.52, 38.66, 288.09, 350.0),
                    "USDA SR Legacy · khoai lang luộc 150g, trứng luộc 100g, cải bó xôi 40g, cà chua 60g. Chưa tính dầu, sốt hoặc gia vị thêm.", "sweet-potato-egg"),
            new SeedFood("Salad đậu gà và bơ", "1 tô (300g)", 298.0, 11.95, 40.18, 11.85,
                    new NutritionDetails(13.52, 8.52, 16.6, 865.2, 77.7, 3.87, 18.7, 233.47, 300.0),
                    "USDA SR Legacy · đậu gà luộc 110g, bơ 60g, dưa leo 60g, cà chua 70g. Chưa tính dầu, sốt hoặc gia vị thêm.", "chickpea-avocado"),
            new SeedFood("Cơm gạo lứt đậu hũ và đậu nành Nhật", "1 tô (350g)", 406.9, 29.7, 46.28, 13.76,
                    new NutritionDetails(8.38, null, 24.6, 721.4, 737.7, 5.15, 5.59, 257.24, 350.0),
                    "USDA SR Legacy · cơm lứt 140g, đậu hũ cứng 100g, đậu nành Nhật 70g, dưa leo 40g. Chưa tính dầu, sốt hoặc gia vị thêm.", "tofu-rice"),
            new SeedFood("Bánh mì nguyên cám bơ trứng", "1 phần (170g)", 357.1, 17.25, 36.37, 16.54,
                    new NutritionDetails(8.52, 4.42, 405.2, 549.6, 110.2, 2.7, 6.0, 95.8, 170.0),
                    "USDA SR Legacy · bánh mì nướng 60g, bơ 60g, trứng luộc 50g. Chưa tính dầu, sốt hoặc gia vị thêm.", "avocado-toast"),
            new SeedFood("Sữa chua Hy Lạp xoài hạt chia", "1 bát (260g)", 197.1, 17.76, 24.59, 4.04,
                    new NutritionDetails(5.04, null, 56.6, 420.2, 239.1, 1.04, 36.56, 211.69, 260.0),
                    "USDA SR Legacy · sữa chua Hy Lạp 0% béo 150g, xoài 100g, hạt chia 10g. Chưa tính dầu, sốt hoặc gia vị thêm.", "mango-chia"),
            new SeedFood("Cháo yến mạch chuối hạnh nhân", "1 bát (275g)", 285.85, 8.62, 43.1, 10.49,
                    new NutritionDetails(7.02, 10.92, 8.15, 522.35, 60.55, 2.38, 6.96, 211.09, 275.0),
                    "USDA SR Legacy · yến mạch nấu nước 180g, chuối 80g, hạnh nhân 15g. Chưa tính dầu, sốt hoặc gia vị thêm.", "banana-oats"),
            new SeedFood("Salad diêm mạch ức gà", "1 tô (320g)", 314.3, 34.96, 29.74, 5.81,
                    new NutritionDetails(5.08, 3.05, 110.1, 825.9, 80.5, 4.0, 20.83, 247.39, 320.0),
                    "USDA SR Legacy · diêm mạch chín 120g, ức gà nướng 90g, cải bó xôi 40g, cà chua 70g. Chưa tính dầu, sốt hoặc gia vị thêm.", "quinoa-chicken"),
            new SeedFood("Sữa chua Hy Lạp dâu tây và việt quất", "1 bát (270g)", 139.4, 16.12, 18.02, 0.96,
                    new NutritionDetails(2.6, 13.26, 55.2, 357.1, 179.2, 0.53, 46.01, 233.42, 270.0),
                    "USDA SR Legacy · sữa chua Hy Lạp 0% béo 150g, dâu tây 70g, việt quất 50g. Chưa tính dầu, sốt hoặc gia vị thêm.", "berry-yogurt"),
            new SeedFood("Trái cây cắt miếng ổi, đu đủ và dứa", "1 đĩa (240g)", 128.8, 2.85, 30.61, 1.06,
                    new NutritionDetails(6.8, 21.27, 8.8, 566.4, 40.8, 0.64, 269.6, 203.89, 240.0),
                    "USDA SR Legacy · ổi 80g, đu đủ 80g, dứa 80g. Chưa tính dầu, sốt hoặc gia vị thêm.", "fruit-trio"),
            new SeedFood("Hạt diêm mạch nấu chín", "100g", 120.0, 4.4, 21.3, 1.92,
                    new NutritionDetails(2.8, 0.87, 7.0, 172.0, 17.0, 1.49, 0.0, 71.61, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 168917", "quinoa"),
            new SeedFood("Đậu nành Nhật luộc (edamame)", "100g", 121.0, 11.91, 8.91, 5.2,
                    new NutritionDetails(5.2, 2.18, 6.0, 436.0, 63.0, 2.27, 6.1, 72.77, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 168411", "edamame"),
            new SeedFood("Đậu gà luộc không muối", "100g", 164.0, 8.86, 27.42, 2.59,
                    new NutritionDetails(7.6, 4.8, 7.0, 291.0, 49.0, 2.89, 1.3, 60.21, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 173757", "chickpeas"),
            new SeedFood("Đậu đen luộc không muối", "100g", 132.0, 8.86, 23.71, 0.54,
                    new NutritionDetails(8.7, 0.32, 1.0, 355.0, 27.0, 2.1, 0.0, 65.74, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 173735", "black-beans"),
            new SeedFood("Cải bó xôi tươi", "100g", 23.0, 2.86, 3.63, 0.39,
                    new NutritionDetails(2.2, 0.42, 79.0, 558.0, 99.0, 2.71, 28.1, 91.4, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 168462", "spinach"),
            new SeedFood("Xà lách lá xanh", "100g", 15.0, 1.36, 2.87, 0.15,
                    new NutritionDetails(1.3, 0.78, 28.0, 194.0, 36.0, 0.86, 9.2, 94.98, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 169249", "lettuce"),
            new SeedFood("Hạnh nhân nguyên hạt", "100g", 579.0, 21.15, 21.55, 49.93,
                    new NutritionDetails(12.5, 4.35, 1.0, 733.0, 269.0, 3.71, 0.0, 4.41, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 170567", "almonds"),
            new SeedFood("Hạt óc chó", "100g", 654.0, 15.23, 13.71, 65.21,
                    new NutritionDetails(6.7, 2.61, 2.0, 441.0, 98.0, 2.91, 1.3, 4.07, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 170187", "walnuts"),
            new SeedFood("Hạt chia khô", "100g", 486.0, 16.54, 42.12, 30.74,
                    new NutritionDetails(34.4, null, 16.0, 407.0, 631.0, 7.72, 1.6, 5.8, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 170554", "chia"),
            new SeedFood("Dâu tây", "100g", 32.0, 0.67, 7.68, 0.3,
                    new NutritionDetails(2.0, 4.89, 1.0, 153.0, 16.0, 0.41, 58.8, 90.95, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 167762", "strawberries"),
            new SeedFood("Việt quất", "100g", 57.0, 0.74, 14.49, 0.33,
                    new NutritionDetails(2.4, 9.96, 1.0, 77.0, 6.0, 0.28, 9.7, 84.21, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 171711", "blueberries"),
            new SeedFood("Dứa (thơm)", "100g", 50.0, 0.54, 13.12, 0.12,
                    new NutritionDetails(1.4, 9.85, 1.0, 109.0, 13.0, 0.29, 47.8, 86.0, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 169124", "pineapple"),
            new SeedFood("Đu đủ chín", "100g", 43.0, 0.47, 10.82, 0.26,
                    new NutritionDetails(1.7, 7.82, 8.0, 182.0, 20.0, 0.25, 60.9, 88.06, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 169926", "papaya"),
            new SeedFood("Ổi", "100g", 68.0, 2.55, 14.32, 0.95,
                    new NutritionDetails(5.4, 8.92, 2.0, 417.0, 18.0, 0.26, 228.3, 80.8, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 173044", "guava"),
            new SeedFood("Kiwi xanh", "100g", 61.0, 1.14, 14.66, 0.52,
                    new NutritionDetails(3.0, 8.99, 3.0, 312.0, 34.0, 0.31, 92.7, 83.07, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 168153", "kiwi"),
            new SeedFood("Bánh mì nguyên cám nướng", "100g", 306.0, 16.27, 51.16, 4.07,
                    new NutritionDetails(7.5, 5.77, 565.0, 326.0, 130.0, 2.96, 0.0, 24.25, 100.0),
                    "USDA FoodData Central · SR Legacy · FDC 172689", "wheat-toast"),

            new SeedFood("Cơm trắng chín", "100g", 130.0, 2.7, 28.0, 0.3),
            new SeedFood("Cơm gạo lứt chín", "100g", 111.0, 2.6, 23.0, 0.9),
            new SeedFood("Bún tươi", "100g", 110.0, 1.7, 25.7, 0.2),
            new SeedFood("Phở/bánh phở tươi", "100g", 143.0, 2.5, 31.0, 0.4),
            new SeedFood("Mì trứng/mì vàng chín", "100g", 138.0, 4.5, 25.0, 2.1),
            new SeedFood("Miến dong chín", "100g", 100.0, 0.2, 24.0, 0.1),
            new SeedFood("Bánh mì trắng", "100g", 265.0, 9.0, 49.0, 3.2),
            new SeedFood("Khoai lang luộc", "100g", 86.0, 1.6, 20.1, 0.1),
            new SeedFood("Khoai tây luộc", "100g", 87.0, 1.9, 20.1, 0.1),
            new SeedFood("Bắp/ngô luộc", "100g", 96.0, 3.4, 21.0, 1.5),
            new SeedFood("Yến mạch cán dẹt", "100g", 389.0, 16.9, 66.3, 6.9),
            new SeedFood("Ức gà không da chín", "100g", 165.0, 31.0, 0.0, 3.6),
            new SeedFood("Đùi gà có da chín", "100g", 215.0, 18.0, 0.0, 15.0),
            new SeedFood("Thịt heo nạc chín", "100g", 242.0, 27.0, 0.0, 14.0),
            new SeedFood("Thịt heo ba chỉ chín", "100g", 518.0, 9.3, 0.0, 53.0),
            new SeedFood("Sườn heo nướng", "100g", 290.0, 20.0, 0.0, 23.0),
            new SeedFood("Thịt bò nạc chín", "100g", 250.0, 26.0, 0.0, 15.0),
            new SeedFood("Cá basa/cá tra chín", "100g", 150.0, 18.0, 0.0, 8.0),
            new SeedFood("Cá hồi chín", "100g", 208.0, 20.0, 0.0, 13.0),
            new SeedFood("Cá ngừ chín", "100g", 132.0, 28.0, 0.0, 1.3),
            new SeedFood("Tôm luộc", "100g", 99.0, 24.0, 0.2, 0.3),
            new SeedFood("Mực luộc/hấp", "100g", 92.0, 15.6, 3.1, 1.4),
            new SeedFood("Trứng gà", "1 quả (~50g)", 70.0, 6.0, 0.6, 5.0),
            new SeedFood("Lòng trắng trứng", "100g", 52.0, 10.9, 0.7, 0.2),
            new SeedFood("Đậu hũ trắng", "100g", 76.0, 8.0, 1.9, 4.8),
            new SeedFood("Đậu hũ chiên", "100g", 271.0, 17.0, 8.0, 20.0),
            new SeedFood("Đậu xanh nấu chín", "100g", 105.0, 7.0, 19.0, 0.4),
            new SeedFood("Đậu phộng rang", "100g", 567.0, 25.8, 16.1, 49.2),
            new SeedFood("Rau cải thìa luộc", "100g", 13.0, 1.5, 2.2, 0.2),
            new SeedFood("Rau muống luộc", "100g", 19.0, 2.6, 3.1, 0.2),
            new SeedFood("Bông cải xanh luộc", "100g", 35.0, 2.4, 7.2, 0.4),
            new SeedFood("Cà rốt luộc", "100g", 35.0, 0.8, 8.2, 0.2),
            new SeedFood("Dưa leo", "100g", 15.0, 0.7, 3.6, 0.1),
            new SeedFood("Cà chua", "100g", 18.0, 0.9, 3.9, 0.2),
            new SeedFood("Bắp cải luộc", "100g", 23.0, 1.3, 5.5, 0.1),
            new SeedFood("Nấm rơm/nấm tươi", "100g", 22.0, 3.1, 3.3, 0.3),
            new SeedFood("Chuối", "100g", 89.0, 1.1, 22.8, 0.3),
            new SeedFood("Táo", "100g", 52.0, 0.3, 13.8, 0.2),
            new SeedFood("Cam", "100g", 47.0, 0.9, 11.8, 0.1),
            new SeedFood("Xoài chín", "100g", 60.0, 0.8, 15.0, 0.4),
            new SeedFood("Dưa hấu", "100g", 30.0, 0.6, 7.6, 0.2),
            new SeedFood("Bơ", "100g", 160.0, 2.0, 8.5, 14.7),
            new SeedFood("Dừa tươi nước", "100ml", 19.0, 0.7, 3.7, 0.2),
            new SeedFood("Sữa tươi không đường", "100ml", 62.0, 3.2, 4.8, 3.3),
            new SeedFood("Sữa chua không đường", "100g", 61.0, 3.5, 4.7, 3.3),
            new SeedFood("Sữa chua Hy Lạp", "100g", 59.0, 10.0, 3.6, 0.4),
            new SeedFood("Whey protein", "1 muỗng (~30g)", 120.0, 24.0, 3.0, 2.0),
            new SeedFood("Cơm tấm sườn", "1 đĩa", 650.0, 30.0, 82.0, 22.0),
            new SeedFood("Cơm tấm sườn bì chả", "1 đĩa", 850.0, 42.0, 92.0, 35.0),
            new SeedFood("Cơm sườn trứng", "1 đĩa", 800.0, 38.0, 85.0, 34.0),
            new SeedFood("Cơm gà xối mỡ", "1 phần", 900.0, 40.0, 90.0, 42.0),
            new SeedFood("Cơm gà luộc", "1 phần", 620.0, 38.0, 78.0, 18.0),
            new SeedFood("Cơm chiên dương châu", "1 đĩa", 700.0, 20.0, 95.0, 25.0),
            new SeedFood("Cơm bò lúc lắc", "1 phần", 780.0, 38.0, 88.0, 30.0),
            new SeedFood("Cơm thịt kho trứng", "1 phần", 750.0, 34.0, 82.0, 32.0),
            new SeedFood("Cơm cá kho", "1 phần", 600.0, 32.0, 80.0, 16.0),
            new SeedFood("Cơm ức gà áp chảo", "1 phần", 520.0, 42.0, 70.0, 8.0),
            new SeedFood("Cơm trứng chiên", "1 phần", 580.0, 18.0, 80.0, 20.0),
            new SeedFood("Cơm chay đậu hũ", "1 phần", 560.0, 20.0, 82.0, 16.0),
            new SeedFood("Phở bò", "1 tô", 550.0, 32.0, 75.0, 14.0),
            new SeedFood("Phở gà", "1 tô", 480.0, 30.0, 68.0, 10.0),
            new SeedFood("Bún bò Huế", "1 tô", 700.0, 35.0, 80.0, 28.0),
            new SeedFood("Bún riêu", "1 tô", 550.0, 24.0, 70.0, 18.0),
            new SeedFood("Bún thịt nướng", "1 tô", 650.0, 30.0, 85.0, 22.0),
            new SeedFood("Bún chả", "1 phần", 720.0, 35.0, 88.0, 26.0),
            new SeedFood("Bánh canh cua", "1 tô", 620.0, 28.0, 82.0, 20.0),
            new SeedFood("Hủ tiếu Nam Vang", "1 tô", 600.0, 32.0, 78.0, 16.0),
            new SeedFood("Mì Quảng", "1 tô", 650.0, 32.0, 75.0, 25.0),
            new SeedFood("Mì gói thường", "1 gói", 350.0, 7.0, 50.0, 14.0),
            new SeedFood("Mì gói + 1 trứng", "1 tô", 420.0, 13.0, 51.0, 19.0),
            new SeedFood("Mì gói + 2 trứng", "1 tô", 490.0, 19.0, 52.0, 24.0),
            new SeedFood("Cháo trắng", "1 tô", 180.0, 4.0, 39.0, 0.5),
            new SeedFood("Cháo gà", "1 tô", 350.0, 22.0, 45.0, 9.0),
            new SeedFood("Cháo lòng", "1 tô", 520.0, 25.0, 58.0, 22.0),
            new SeedFood("Bánh mì thịt", "1 ổ", 500.0, 20.0, 65.0, 18.0),
            new SeedFood("Bánh mì ốp la", "1 ổ", 550.0, 22.0, 62.0, 24.0),
            new SeedFood("Bánh mì chả cá", "1 ổ", 520.0, 22.0, 62.0, 20.0),
            new SeedFood("Xôi mặn", "1 hộp", 650.0, 22.0, 95.0, 22.0),
            new SeedFood("Xôi gà", "1 hộp", 700.0, 35.0, 90.0, 22.0),
            new SeedFood("Xôi đậu xanh", "1 gói", 500.0, 12.0, 95.0, 8.0),
            new SeedFood("Bánh bao nhân thịt", "1 cái", 320.0, 12.0, 45.0, 10.0),
            new SeedFood("Bánh cuốn", "1 phần", 480.0, 18.0, 75.0, 12.0),
            new SeedFood("Gỏi cuốn tôm thịt", "1 cuốn", 95.0, 5.0, 14.0, 2.0),
            new SeedFood("Chả giò/nem rán", "1 cuốn", 150.0, 5.0, 13.0, 9.0),
            new SeedFood("Bánh xèo", "1 cái", 430.0, 17.0, 45.0, 22.0),
            new SeedFood("Bánh khọt", "1 phần 8 cái", 550.0, 20.0, 60.0, 26.0),
            new SeedFood("Bột chiên", "1 đĩa", 700.0, 20.0, 85.0, 32.0),
            new SeedFood("Nui xào bò", "1 đĩa", 750.0, 35.0, 90.0, 28.0),
            new SeedFood("Mì xào bò", "1 đĩa", 800.0, 35.0, 95.0, 32.0),
            new SeedFood("Gà rán", "1 miếng", 320.0, 20.0, 16.0, 20.0),
            new SeedFood("Khoai tây chiên", "100g", 312.0, 3.4, 41.0, 15.0),
            new SeedFood("Pizza", "1 miếng", 285.0, 12.0, 36.0, 10.0),
            new SeedFood("Hamburger bò", "1 cái", 520.0, 25.0, 45.0, 28.0),
            new SeedFood("Cà phê sữa đá", "1 ly", 180.0, 3.0, 30.0, 5.0),
            new SeedFood("Trà sữa size M", "1 ly", 450.0, 6.0, 70.0, 16.0),
            new SeedFood("Nước mía", "1 ly 500ml", 250.0, 0.0, 65.0, 0.0),
            new SeedFood("Pepsi/Coca thường", "330ml", 139.0, 0.0, 35.0, 0.0),
            new SeedFood("Sinh tố bơ", "1 ly", 450.0, 6.0, 55.0, 24.0),
            new SeedFood("Sữa đậu nành có đường", "250ml", 140.0, 7.0, 20.0, 4.0)
    );
}
