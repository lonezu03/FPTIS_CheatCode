# Giáo án mẫu và kho ảnh AnCai

## Sử dụng

Mở **Luyện tập → Giáo án → Giáo án mẫu** trên web hoặc Flutter. Mở danh sách buổi tập, chọn **Dùng mẫu này**, chỉnh bài, số hiệp, số lần và mức tạ, sau đó lưu. Mỗi lần lưu mẫu tạo một bản riêng. Xem mẫu không tạo lịch tập, buổi tập hay lịch sử.

| Giáo án | Buổi/tuần | Dụng cụ |
| --- | ---: | --- |
| Làm quen tại nhà | 2 | Ghế chắc, tường, thảm |
| Không tạ với thảm tập | 3 | Thảm, tường |
| Toàn thân với tạ đơn | 3 | Tạ đơn, thảm |
| Thân trên và thân dưới tại gym | 4 | Máy tập, tạ đơn, ghế, thảm |

Mỗi buổi gồm 4 bài. Số lần cho bài tập một bên được tính riêng cho từng bên theo ghi chú. Mức tạ khởi tạo bằng 0 để người tập tự chọn. Tham khảo [NHS – bài tập với ghế và tường](https://www.nhs.uk/live-well/exercise/strength-exercises/), [Mayo Clinic – nhóm cơ trung tâm](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851?s=6) và [kỹ thuật tập tạ](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842). Bốn lịch mẫu là gợi ý chung do AnCai biên soạn.

[Giáo án trên web](screenshots/catalog-templates.png) · [Giao diện web trên điện thoại](screenshots/catalog-templates-mobile.png) · [Hướng dẫn bài tập](screenshots/catalog-exercises.png) · [Dinh dưỡng một khẩu phần](screenshots/catalog-foods.png)

## Dữ liệu món ăn

Trong **Kho thực phẩm**, tìm tên món rồi mở chi tiết để xem ảnh, khối lượng, thành phần và dinh dưỡng. Dữ liệu lấy từ [USDA FoodData Central, SR Legacy tháng 4/2018](https://fdc.nal.usda.gov/download-datasets/) ([CSV](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip)). Dùng khối lượng ăn được sau chế biến đối với món chín. Khẩu phần mẫu chưa cộng dầu, sốt hay gia vị bổ sung. Số liệu là ước tính, ảnh chỉ minh họa.

Với mỗi chỉ số, nhân giá trị trên 100 g của từng nguyên liệu với khối lượng tính bằng g, chia 100 rồi cộng. Làm tròn tổng đến 2 chữ số thập phân. Giữ trống nếu có thành phần thiếu số liệu. Nước trong thực phẩm quy đổi xấp xỉ 1 g thành 1 ml. Giá trị năng lượng lấy trực tiếp từ trường kcal.

| Món và ảnh | Khối lượng | kcal | Đạm (g) | Thành phần theo mã FDC × số gam |
| --- | ---: | ---: | ---: | --- |
| [Cơm gạo lứt cá hồi và bông cải](../backend/src/main/resources/static/api/media/catalog/v1/brown-rice-salmon.jpg) | 350 g | 425.5 | 28.59 | cơm lứt 169704 × 150, cá hồi nướng 175168 × 100, bông cải luộc 169967 × 100 |
| [Cơm gà nướng với bắp và dưa leo](../backend/src/main/resources/static/api/media/catalog/v1/corn-chicken-rice.jpg) | 370 g | 426.6 | 37.49 | cơm trắng 169757 × 150, ức gà nướng 171477 × 100, bắp luộc 169999 × 60, dưa leo 168409 × 60 |
| [Bún tôm luộc rau sống](../backend/src/main/resources/static/api/media/catalog/v1/shrimp-noodles.jpg) | 370 g | 305.7 | 24.51 | bún chín 168914 × 160, tôm luộc 171971 × 90, xà lách 169249 × 40, dưa leo 168409 × 50, cà rốt 170393 × 30 |
| [Salad khoai lang trứng luộc](../backend/src/main/resources/static/api/media/catalog/v1/sweet-potato-egg.jpg) | 350 g | 289 | 16.31 | khoai lang luộc 168484 × 150, trứng luộc 173424 × 100, cải bó xôi 168462 × 40, cà chua 170457 × 60 |
| [Salad đậu gà và bơ](../backend/src/main/resources/static/api/media/catalog/v1/chickpea-avocado.jpg) | 300 g | 298 | 11.95 | đậu gà luộc 173757 × 110, bơ 171705 × 60, dưa leo 168409 × 60, cà chua 170457 × 70 |
| [Cơm gạo lứt đậu hũ và đậu nành Nhật](../backend/src/main/resources/static/api/media/catalog/v1/tofu-rice.jpg) | 350 g | 406.9 | 29.7 | cơm lứt 169704 × 140, đậu hũ cứng 172475 × 100, đậu nành Nhật 168411 × 70, dưa leo 168409 × 40 |
| [Bánh mì nguyên cám bơ trứng](../backend/src/main/resources/static/api/media/catalog/v1/avocado-toast.jpg) | 170 g | 357.1 | 17.25 | bánh mì nướng 172689 × 60, bơ 171705 × 60, trứng luộc 173424 × 50 |
| [Sữa chua Hy Lạp xoài hạt chia](../backend/src/main/resources/static/api/media/catalog/v1/mango-chia.jpg) | 260 g | 197.1 | 17.76 | sữa chua Hy Lạp 0% béo 170894 × 150, xoài 169910 × 100, hạt chia 170554 × 10 |
| [Cháo yến mạch chuối hạnh nhân](../backend/src/main/resources/static/api/media/catalog/v1/banana-oats.jpg) | 275 g | 285.85 | 8.62 | yến mạch nấu nước 173905 × 180, chuối 173944 × 80, hạnh nhân 170567 × 15 |
| [Salad diêm mạch ức gà](../backend/src/main/resources/static/api/media/catalog/v1/quinoa-chicken.jpg) | 320 g | 314.3 | 34.96 | diêm mạch chín 168917 × 120, ức gà nướng 171477 × 90, cải bó xôi 168462 × 40, cà chua 170457 × 70 |
| [Sữa chua Hy Lạp dâu tây và việt quất](../backend/src/main/resources/static/api/media/catalog/v1/berry-yogurt.jpg) | 270 g | 139.4 | 16.12 | sữa chua Hy Lạp 0% béo 170894 × 150, dâu tây 167762 × 70, việt quất 171711 × 50 |
| [Trái cây cắt miếng ổi, đu đủ và dứa](../backend/src/main/resources/static/api/media/catalog/v1/fruit-trio.jpg) | 240 g | 128.8 | 2.85 | ổi 173044 × 80, đu đủ 169926 × 80, dứa 169124 × 80 |

### Thực phẩm bổ sung tính trên 100 g

| Thực phẩm và ảnh | FDC | kcal | Đạm (g) |
| --- | ---: | ---: | ---: |
| [Hạt diêm mạch nấu chín](../backend/src/main/resources/static/api/media/catalog/v1/quinoa.jpg) | 168917 | 120 | 4.4 |
| [Đậu nành Nhật luộc (edamame)](../backend/src/main/resources/static/api/media/catalog/v1/edamame.jpg) | 168411 | 121 | 11.91 |
| [Đậu gà luộc không muối](../backend/src/main/resources/static/api/media/catalog/v1/chickpeas.jpg) | 173757 | 164 | 8.86 |
| [Đậu đen luộc không muối](../backend/src/main/resources/static/api/media/catalog/v1/black-beans.jpg) | 173735 | 132 | 8.86 |
| [Cải bó xôi tươi](../backend/src/main/resources/static/api/media/catalog/v1/spinach.jpg) | 168462 | 23 | 2.86 |
| [Xà lách lá xanh](../backend/src/main/resources/static/api/media/catalog/v1/lettuce.jpg) | 169249 | 15 | 1.36 |
| [Hạnh nhân nguyên hạt](../backend/src/main/resources/static/api/media/catalog/v1/almonds.jpg) | 170567 | 579 | 21.15 |
| [Hạt óc chó](../backend/src/main/resources/static/api/media/catalog/v1/walnuts.jpg) | 170187 | 654 | 15.23 |
| [Hạt chia khô](../backend/src/main/resources/static/api/media/catalog/v1/chia.jpg) | 170554 | 486 | 16.54 |
| [Dâu tây](../backend/src/main/resources/static/api/media/catalog/v1/strawberries.jpg) | 167762 | 32 | 0.67 |
| [Việt quất](../backend/src/main/resources/static/api/media/catalog/v1/blueberries.jpg) | 171711 | 57 | 0.74 |
| [Dứa (thơm)](../backend/src/main/resources/static/api/media/catalog/v1/pineapple.jpg) | 169124 | 50 | 0.54 |
| [Đu đủ chín](../backend/src/main/resources/static/api/media/catalog/v1/papaya.jpg) | 169926 | 43 | 0.47 |
| [Ổi](../backend/src/main/resources/static/api/media/catalog/v1/guava.jpg) | 173044 | 68 | 2.55 |
| [Kiwi xanh](../backend/src/main/resources/static/api/media/catalog/v1/kiwi.jpg) | 168153 | 61 | 1.14 |
| [Bánh mì nguyên cám nướng](../backend/src/main/resources/static/api/media/catalog/v1/wheat-toast.jpg) | 172689 | 306 | 16.27 |

Các trường trong `food_nutrient.csv` gồm năng lượng 1008, đạm 1003, carbohydrate 1005, béo 1004, xơ 1079, đường 2000, natri 1093, kali 1092, canxi 1087, sắt 1089, vitamin C 1162 và nước 1051. Đường chưa có số liệu cho hạt chia (170554) và đậu hũ cứng (172475).

## Vận hành

- Backend khởi tạo các mục mới bằng `ExerciseSeeder` và `FoodSeeder`. Giữ nguyên mục đã có khóa, kể cả khi quản trị viên đổi tên, sửa ảnh hoặc lưu trữ. Bản ghi hệ thống cũ trùng tên chỉ nhận khóa, giữ nguyên nội dung. Không sửa dữ liệu cá nhân hay ảnh đã gỡ.
- Triển khai backend trước hai ứng dụng. Không cần migration, máy chủ ảnh hoặc thay đổi cấu hình. Ảnh JPEG nằm ở [thư mục catalog/v1](../backend/src/main/resources/static/api/media/catalog/v1/), qua đường dẫn `/api/media/catalog/v1/<tên>.jpg`. Khi thay ảnh đã phát hành, dùng tên tệp hoặc phiên bản đường dẫn mới để tránh ảnh cũ trong bộ nhớ đệm.
- `GET /api/workout-plans/templates` dùng quyền Fitness và trả mảng bản nháp có ID bài tập thực, không có ID giáo án cá nhân. Chỉ hiện mẫu có đủ bài đang hoạt động, đã duyệt và người dùng chưa loại trừ. Web và Flutter dùng `POST /api/workout-plans` khi lưu.
- Xác minh bằng `CatalogContentIntegrationTest`, `WorkoutPlansPage.test.tsx` và `workout_plan_templates_test.dart`.

## Bộ lệnh tạo ảnh

Dùng công cụ ImageGen tích hợp. Ghép mô tả chung với từng dòng tương ứng. Chuyển ảnh sang JPEG rộng 640 px khi đóng gói.

### Bài tập

> Use case: photorealistic-natural. Asset type: one square image for the exercise library of AnCai. Professional editorial sports photograph of a fully clothed Vietnamese adult in their thirties wearing a simple muted teal athletic t-shirt, navy training pants and white trainers. Soft natural daylight, warm off-white wall and light oak floor, uncluttered modern studio. Clear anatomically correct demonstration, one single moment, one person, full body including feet and equipment comfortably inside the square frame, subject centered with 12% breathing room on all sides. No text, no branding, no graphics, no inset or collage. Exercise:

- [wall-push-up](../backend/src/main/resources/static/api/media/catalog/v1/wall-push-up.jpg) — Wall push-up. Side view of a woman facing a wall on the right, palms flat on the wall at chest height, elbows bent, feet planted two steps away, leaning diagonally toward the wall, torso and legs straight.
- [chair-squat](../backend/src/main/resources/static/api/media/catalog/v1/chair-squat.jpg) — Sit to stand. A man with arms crossed at chest, mid way rising from a sturdy dining chair with his hips just above the seat, both feet flat hip width apart and under knees, neutral back. Three-quarter side view.
- [calf-raise](../backend/src/main/resources/static/api/media/catalog/v1/calf-raise.jpg) — Supported standing calf raise. A woman holding the back of a sturdy chair lightly with both hands. Both heels clearly lifted off the ground at the same height, balancing evenly on the balls of both feet, upright posture. Side view.
- [side-leg-raise](../backend/src/main/resources/static/api/media/catalog/v1/side-leg-raise.jpg) — Standing side leg raise. Front view of woman with one hand lightly on the back of a sturdy chair at her side. Upright torso and level hips, one foot planted and the other leg straight extended outwards to the opposite side away from chair at 25 degrees, toes pointing forward.
- [squat](../backend/src/main/resources/static/api/media/catalog/v1/squat.jpg) — Bodyweight squat. Three-quarter side profile of a man, feet shoulder width flat on the ground, hips back, knees bent 80 degrees aligned with feet, balanced straight back, arms held out in front. No equipment.
- [glute-bridge](../backend/src/main/resources/static/api/media/catalog/v1/glute-bridge.jpg) — Glute bridge on a dark yoga mat. Strict side profile of man lying on his back with both feet flat near hips, knees bent, arms lying alongside body, hips lifted, forming a straight diagonal shoulder-hip-knee line, head and shoulders resting on mat.
- [bird-dog](../backend/src/main/resources/static/api/media/catalog/v1/bird-dog.jpg) — Bird dog core exercise. Side view of woman on all fours on a dark yoga mat, right arm reaching forward and opposite left leg extended straight back, both parallel to floor. Supporting left hand under shoulder and right knee under hip firmly on mat. Neutral flat back and neck, gaze down.
- [knee-push-up](../backend/src/main/resources/static/api/media/catalog/v1/knee-push-up.jpg) — Kneeling push-up. Strict side view of woman doing a modified push up with knees on yoga mat, arms bent, palms just wider than shoulders, straight line from shoulders to knees. Lower legs resting behind her.
- [reverse-lunge](../backend/src/main/resources/static/api/media/catalog/v1/reverse-lunge.jpg) — Bodyweight reverse lunge. Three-quarter side view of a man with hands on hips and feet far apart front to back, front knee bent at a right angle above ankle, rear knee hovering a few inches above floor, rear heel raised, upper body vertical.
- [dumbbell-squat](../backend/src/main/resources/static/api/media/catalog/v1/dumbbell-squat.jpg) — Dumbbell squat. Man wearing a teal shirt, three-quarter front view, hips back and knees bent about 80 degrees, feet flat and shoulder width apart. Holding two small dark hex dumbbells hanging at his sides, arms straight outside his thighs.
- [floor-press](../backend/src/main/resources/static/api/media/catalog/v1/floor-press.jpg) — Dumbbell floor press. Man lying flat on his back on a dark yoga mat, knees bent and feet flat. Holding a pair of dark hex dumbbells directly above his chest with both arms extended toward the ceiling, palms facing forward. Camera slightly elevated from the side, whole body in frame.
- [bent-row](../backend/src/main/resources/static/api/media/catalog/v1/bent-row.jpg) — Dumbbell bent-over row. Side angle of a woman with both feet planted, knees slightly bent and hips hinged, torso angled forward 45 degrees with a flat straight back. Both elbows pulled back toward her hips, a small black hex dumbbell in each hand at lower rib height, forearms vertical.
- [hammer-curl](../backend/src/main/resources/static/api/media/catalog/v1/hammer-curl.jpg) — Standing dumbbell hammer curl. Three quarter front view of a man standing upright with elbows pinned to ribs, elbows bent at 90 degrees, holding two small black hex dumbbells with thumbs pointed upward, weights vertical, palms facing one another.

### Món ăn và thực phẩm

> Use case: photorealistic-natural. One square editorial food photograph for an AnCai nutrition catalog, realistic Vietnamese home kitchen styling. A single serving in matte ivory ceramic on pale warm neutral stone, beautifully lit from the left by a large window. Close three-quarter overhead view, entire rim visible, dish centered filling 82 percent of the frame. Appealing true-to-life ingredients, no utensils, no props, no people, no text, no garnishes, no additional ingredients or sauces. Dish:

- [brown-rice-salmon](../backend/src/main/resources/static/api/media/catalog/v1/brown-rice-salmon.jpg) — Brown rice with a single fillet of baked pink salmon and bright green steamed broccoli florets laid side by side on a round plate.
- [corn-chicken-rice](../backend/src/main/resources/static/api/media/catalog/v1/corn-chicken-rice.jpg) — Vietnamese steamed white rice with sliced roasted skinless chicken breast, sweet yellow corn kernels and cucumber slices, neatly arranged side by side on a round plate.
- [shrimp-noodles](../backend/src/main/resources/static/api/media/catalog/v1/shrimp-noodles.jpg) — Vietnamese thin white rice vermicelli bowl with pink cooked peeled shrimp, fresh lettuce ribbons, thin cucumber batons and finely julienned raw carrot, dry style without broth.
- [sweet-potato-egg](../backend/src/main/resources/static/api/media/catalog/v1/sweet-potato-egg.jpg) — Warm salad plate with chunks of boiled peeled orange sweet potato, two hard-boiled chicken eggs halved showing four golden yolks, baby spinach leaves and tomato wedges.
- [chickpea-avocado](../backend/src/main/resources/static/api/media/catalog/v1/chickpea-avocado.jpg) — Chickpea salad bowl with cooked beige chickpeas, ripe avocado cubes, diced cucumber and red tomato, generously tossed.
- [tofu-rice](../backend/src/main/resources/static/api/media/catalog/v1/tofu-rice.jpg) — Brown rice bowl topped with fresh plain white firm tofu cubes, shelled green edamame beans and thin cucumber half moons.
- [avocado-toast](../backend/src/main/resources/static/api/media/catalog/v1/avocado-toast.jpg) — Two small toasted whole wheat bread slices on a plate, spread with chunky mashed avocado and topped with slices of one hard boiled egg.
- [mango-chia](../backend/src/main/resources/static/api/media/catalog/v1/mango-chia.jpg) — Small bowl of thick plain white Greek yogurt, topped with generous cubes of bright golden fresh mango and a trail of tiny black chia seeds.
- [banana-oats](../backend/src/main/resources/static/api/media/catalog/v1/banana-oats.jpg) — Bowl of creamy cooked oatmeal with a neat fan of sliced fresh banana and chopped raw almonds, no milk or syrup.
- [quinoa-chicken](../backend/src/main/resources/static/api/media/catalog/v1/quinoa-chicken.jpg) — Cooked white quinoa salad with sliced roasted skinless chicken breast, baby spinach leaves and fresh red tomato wedges.
- [berry-yogurt](../backend/src/main/resources/static/api/media/catalog/v1/berry-yogurt.jpg) — Bowl of plain white Greek yogurt topped with fresh sliced strawberries and ripe blueberries, no added topping.
- [fruit-trio](../backend/src/main/resources/static/api/media/catalog/v1/fruit-trio.jpg) — Tropical fruit platter with fresh guava slices with green skin, bright orange papaya chunks and golden pineapple cubes arranged in three distinct sections.
- [quinoa](../backend/src/main/resources/static/api/media/catalog/v1/quinoa.jpg) — Cooked fluffy pale ivory quinoa grains, visible curls in a small bowl.
- [edamame](../backend/src/main/resources/static/api/media/catalog/v1/edamame.jpg) — Shelled, steamed edamame beans, bright green, in a small bowl, no pods.
- [chickpeas](../backend/src/main/resources/static/api/media/catalog/v1/chickpeas.jpg) — A small bowl of cooked plain beige chickpeas.
- [black-beans](../backend/src/main/resources/static/api/media/catalog/v1/black-beans.jpg) — A bowl of cooked unsweetened black beans, drained.
- [spinach](../backend/src/main/resources/static/api/media/catalog/v1/spinach.jpg) — Fresh green baby spinach leaves on a plate.
- [lettuce](../backend/src/main/resources/static/api/media/catalog/v1/lettuce.jpg) — A few crisp ruffled green leaf lettuce leaves on a plate.
- [almonds](../backend/src/main/resources/static/api/media/catalog/v1/almonds.jpg) — A small bowl of whole raw unsalted almonds, brown skin on.
- [walnuts](../backend/src/main/resources/static/api/media/catalog/v1/walnuts.jpg) — A small bowl of shelled walnut halves.
- [chia](../backend/src/main/resources/static/api/media/catalog/v1/chia.jpg) — A tiny bowl full of dry black and white chia seeds, distinct oval seeds.
- [strawberries](../backend/src/main/resources/static/api/media/catalog/v1/strawberries.jpg) — Fresh ripe red strawberries, some halved, on a small plate.
- [blueberries](../backend/src/main/resources/static/api/media/catalog/v1/blueberries.jpg) — Fresh deep blue blueberries in a bowl.
- [pineapple](../backend/src/main/resources/static/api/media/catalog/v1/pineapple.jpg) — Ripe golden pineapple chunks on a plate, no skin.
- [papaya](../backend/src/main/resources/static/api/media/catalog/v1/papaya.jpg) — Fresh ripe orange papaya, peeled and cubed on a small plate.
- [guava](../backend/src/main/resources/static/api/media/catalog/v1/guava.jpg) — Fresh tropical guava wedges with light green skins and pink flesh on a small plate.
- [kiwi](../backend/src/main/resources/static/api/media/catalog/v1/kiwi.jpg) — Slices of fresh green kiwifruit on a plate, black seeds, white cores.
- [wheat-toast](../backend/src/main/resources/static/api/media/catalog/v1/wheat-toast.jpg) — Two lightly toasted slices of whole wheat sandwich bread on a small plate.
