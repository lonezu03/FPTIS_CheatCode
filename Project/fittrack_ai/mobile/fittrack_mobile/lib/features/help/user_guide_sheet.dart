import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../auth/auth_session.dart';

Future<void> showUserGuideSheet(BuildContext context, AuthUser user) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (context) => FractionallySizedBox(
      heightFactor: .94,
      child: UserGuideSheet(user: user),
    ),
  );
}

class UserGuideSheet extends StatefulWidget {
  const UserGuideSheet({super.key, required this.user});

  final AuthUser user;

  @override
  State<UserGuideSheet> createState() => _UserGuideSheetState();
}

class _UserGuideSheetState extends State<UserGuideSheet> {
  String selectedId = 'overview';
  int stepIndex = 0;

  List<_GuideModule> get modules => _guideModules
      .where((module) => module.isAvailable(widget.user))
      .toList(growable: false);

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final available = modules;
    final module = available.firstWhere(
      (item) => item.id == selectedId,
      orElse: () => available.first,
    );
    final step = module.steps[math.min(stepIndex, module.steps.length - 1)];

    return Material(
      color: theme.colorScheme.surface,
      borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Container(
            width: 42,
            height: 4,
            margin: const EdgeInsets.only(top: 10),
            decoration: BoxDecoration(
              color: theme.colorScheme.outlineVariant,
              borderRadius: BorderRadius.circular(99),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 8, 10),
            child: Row(
              children: [
                CircleAvatar(
                  backgroundColor: theme.colorScheme.primaryContainer,
                  foregroundColor: theme.colorScheme.onPrimaryContainer,
                  child: const Icon(Icons.help_outline_rounded),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Hướng dẫn sử dụng AnCai',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        'Theo các mục bạn đang dùng.',
                        style: TextStyle(fontSize: 12),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Đóng',
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
          ),
          _PermissionSummary(user: widget.user),
          const SizedBox(height: 10),
          const Divider(height: 1),
          SizedBox(
            height: 58,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
              scrollDirection: Axis.horizontal,
              itemCount: available.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final item = available[index];
                final selected = item.id == module.id;
                return ChoiceChip(
                  selected: selected,
                  avatar: Icon(item.icon, size: 17),
                  label: Text(item.title),
                  onSelected: (_) => setState(() {
                    selectedId = item.id;
                    stepIndex = 0;
                  }),
                );
              },
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(18, 18, 18, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${module.title.toUpperCase()} · BƯỚC ${stepIndex + 1}/${module.steps.length}',
                    style: TextStyle(
                      color: theme.colorScheme.primary,
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                      letterSpacing: .7,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    step.title,
                    style: theme.textTheme.headlineSmall?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 14),
                  _GuideIllustration(
                    visual: step.visual,
                    focusLabel: step.focusLabel,
                  ),
                  const SizedBox(height: 18),
                  Text(
                    step.description,
                    style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(13),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primaryContainer.withValues(
                        alpha: .48,
                      ),
                      border: Border.all(
                        color: theme.colorScheme.primary.withValues(alpha: .24),
                      ),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.check_circle_outline,
                          size: 19,
                          color: theme.colorScheme.primary,
                        ),
                        const SizedBox(width: 9),
                        Expanded(
                          child: Text.rich(
                            TextSpan(
                              children: [
                                const TextSpan(
                                  text: 'Thao tác: ',
                                  style: TextStyle(fontWeight: FontWeight.w800),
                                ),
                                TextSpan(text: step.action),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            decoration: BoxDecoration(
              color: theme.colorScheme.surface,
              border: Border(
                top: BorderSide(color: theme.colorScheme.outlineVariant),
              ),
            ),
            child: Row(
              children: [
                OutlinedButton.icon(
                  onPressed: stepIndex == 0
                      ? null
                      : () => setState(() => stepIndex -= 1),
                  icon: const Icon(Icons.chevron_left),
                  label: const Text('Trước'),
                ),
                const Spacer(),
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: List.generate(
                    module.steps.length,
                    (index) => AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      width: index == stepIndex ? 24 : 8,
                      height: 8,
                      margin: const EdgeInsets.symmetric(horizontal: 3),
                      decoration: BoxDecoration(
                        color: index == stepIndex
                            ? theme.colorScheme.primary
                            : theme.colorScheme.outlineVariant,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                ),
                const Spacer(),
                if (stepIndex < module.steps.length - 1)
                  FilledButton.icon(
                    onPressed: () => setState(() => stepIndex += 1),
                    iconAlignment: IconAlignment.end,
                    icon: const Icon(Icons.chevron_right),
                    label: const Text('Tiếp'),
                  )
                else
                  FilledButton(
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Đã hiểu'),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PermissionSummary extends StatelessWidget {
  const _PermissionSummary({required this.user});

  final AuthUser user;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final permissions = <(String, bool)>[
      ('Đặt cơm', user.isAdmin || user.lunchEnabled),
      ('Rèn luyện', user.isAdmin || user.fitnessEnabled),
      ('Sức khỏe', user.isAdmin || user.healthEnabled),
      ('Việc cần làm', user.isAdmin || user.todoEnabled),
      ('Thời khóa biểu', user.isAdmin || user.scheduleEnabled),
      ('Câu nói', user.isAdmin || user.quoteEnabled),
      ('Nhật ký', user.isAdmin || user.journalEnabled),
      ('Chatbot', user.isAdmin || user.chatbotEnabled),
      ('Tài chính', user.isAdmin || user.financeEnabled),
    ];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            user.isAdmin
                ? 'Quyền của bạn · Admin có toàn quyền'
                : 'Quyền của bạn',
            style: theme.textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 7),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: permissions.map((permission) {
              final (label, enabled) = permission;
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                decoration: BoxDecoration(
                  color: enabled
                      ? theme.colorScheme.primaryContainer
                      : theme.colorScheme.surfaceContainerLow,
                  border: Border.all(
                    color: enabled
                        ? theme.colorScheme.primary.withValues(alpha: .25)
                        : theme.colorScheme.outlineVariant,
                  ),
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      enabled ? Icons.check_circle : Icons.lock_outline,
                      size: 13,
                      color: enabled
                          ? theme.colorScheme.primary
                          : theme.colorScheme.outline,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '$label · ${enabled ? 'Được dùng' : 'Chưa cấp'}',
                      style: const TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }
}

enum _GuidePermission {
  lunch,
  fitness,
  health,
  todo,
  schedule,
  quote,
  journal,
  finance,
  assistant,
  admin,
}

class _GuideModule {
  const _GuideModule({
    required this.id,
    required this.title,
    required this.icon,
    required this.steps,
    this.permission,
  });

  final String id;
  final String title;
  final IconData icon;
  final _GuidePermission? permission;
  final List<_GuideStep> steps;

  bool isAvailable(AuthUser user) {
    if (permission == null) return true;
    if (user.isAdmin) return true;
    return switch (permission!) {
      _GuidePermission.lunch => user.lunchEnabled,
      _GuidePermission.fitness => user.fitnessEnabled,
      _GuidePermission.health => user.healthEnabled,
      _GuidePermission.todo => user.todoEnabled,
      _GuidePermission.schedule => user.scheduleEnabled,
      _GuidePermission.quote => user.quoteEnabled,
      _GuidePermission.journal => user.journalEnabled,
      _GuidePermission.finance => user.financeEnabled,
      _GuidePermission.assistant => user.chatbotEnabled,
      _GuidePermission.admin => false,
    };
  }
}

class _GuideStep {
  const _GuideStep({
    required this.title,
    required this.description,
    required this.action,
    required this.visual,
    required this.focusLabel,
  });

  final String title;
  final String description;
  final String action;
  final _GuideVisual visual;
  final String focusLabel;
}

enum _GuideVisual {
  navigation,
  lunchMenu,
  lunchDishes,
  lunchCart,
  lunchReview,
  lunchPayment,
  lunchHistory,
  todo,
  schedule,
  fitness,
  health,
  notifications,
  profile,
  admin,
}

const _guideModules = <_GuideModule>[
  _GuideModule(
    id: 'overview',
    title: 'Bắt đầu',
    icon: Icons.dashboard_outlined,
    steps: [
      _GuideStep(
        title: 'Chọn chức năng từ thanh điều hướng',
        description: 'Thanh dưới hiện các mục bạn hay dùng; phần còn lại nằm trong “Thêm”. Ô Tìm chức năng trong “Thêm” nhận cả chữ không dấu và từ quen dùng, ví dụ “dan guitar”, “deadline”.',
        action: 'Nhấn biểu tượng module; vào “Thêm” để mở hoặc tìm phần còn lại.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Thanh chức năng',
      ),
      _GuideStep(
        title: 'Tổng quan được cá nhân hóa theo quyền',
        description: 'Tổng quan gom dữ liệu từ các mục bạn đang dùng. Câu nói hôm nay (nếu được cấp) nằm ngay dưới lời chào.',
        action: 'Nhấn thẻ hoặc gợi ý để mở chức năng liên quan.',
        visual: _GuideVisual.health,
        focusLabel: 'Thẻ tổng quan',
      ),
    ],
  ),
  _GuideModule(
    id: 'lunch',
    title: 'Đặt cơm',
    icon: Icons.lunch_dining_outlined,
    permission: _GuidePermission.lunch,
    steps: [
      _GuideStep(
        title: 'Chọn menu và đúng người nhận',
        description: 'Nếu có nhiều quán, chọn menu trước. Có thể đặt cho bản thân hoặc đồng nghiệp; người nhận là người được trừ quỹ hoặc ghi công nợ.',
        action: 'Kiểm tra menu và người nhận trước khi chọn món.',
        visual: _GuideVisual.lunchMenu,
        focusLabel: 'Menu & người nhận',
      ),
      _GuideStep(
        title: 'Chọn đủ món cho từng phần',
        description: 'Cơm thường cần đúng 2 món phía trên dấu + và có thể chọn trùng. Món đơn chỉ cần 1 món phía dưới dấu +. Món thêm được cộng theo giá.',
        action: 'Chọn món rồi nhấn “Thêm phần vào giỏ”.',
        visual: _GuideVisual.lunchDishes,
        focusLabel: 'Vùng chọn món',
      ),
      _GuideStep(
        title: 'Kiểm tra giỏ trước khi đặt',
        description: 'Bạn đặt được nhiều phần cùng lúc. Quỹ được trừ trước, thiếu thì ghi nợ người nhận.',
        action: 'Đọc lại người nhận, món, món thêm và tổng tiền.',
        visual: _GuideVisual.lunchCart,
        focusLabel: 'Giỏ đặt cơm',
      ),
      _GuideStep(
        title: 'Đánh giá món đã ăn',
        description: 'Chỉ người nhận phần ăn mới được đánh giá đơn của mình. Mở Lịch sử, chọn Đánh giá món, chấm sao và ghi nhận xét để mọi người tham khảo.',
        action: 'Vào Lịch sử → chọn đơn → Đánh giá món → lưu nhận xét.',
        visual: _GuideVisual.lunchReview,
        focusLabel: 'Nút Đánh giá món',
      ),
      _GuideStep(
        title: 'Nạp quỹ hoặc thanh toán công nợ',
        description: 'Chọn đúng luồng Nạp quỹ hoặc Trả công nợ, nhập số tiền và chuyển khoản bằng QR. Số dư chỉ thay đổi sau khi admin kiểm tra và duyệt.',
        action: 'Kiểm tra loại thanh toán, QR, số tiền rồi gửi yêu cầu.',
        visual: _GuideVisual.lunchPayment,
        focusLabel: 'Thanh toán & QR',
      ),
      _GuideStep(
        title: 'Đối soát lịch sử và sổ quỹ',
        description: 'Lịch sử lưu món, người nhận và trạng thái từng phần. Sổ quỹ lưu lần nạp, trừ, hoàn hoặc điều chỉnh cùng số dư sau giao dịch.',
        action: 'Dùng Lịch sử kiểm tra đơn và Sổ quỹ kiểm tra tiền.',
        visual: _GuideVisual.lunchHistory,
        focusLabel: 'Lịch sử & Sổ quỹ',
      ),
    ],
  ),
  _GuideModule(
    id: 'todo',
    title: 'Việc cần làm',
    icon: Icons.checklist_outlined,
    permission: _GuidePermission.todo,
    steps: [
      _GuideStep(
        title: 'Phân biệt bắt đầu, hạn chót và nhắc nhở',
        description: 'Điền đủ các mốc để việc hiện đúng ở Hôm nay, Sắp tới hay Quá hạn.',
        action: 'Nhập nội dung, các mốc thời gian, danh mục rồi lưu.',
        visual: _GuideVisual.todo,
        focusLabel: 'Mốc thời gian',
      ),
      _GuideStep(
        title: 'Dùng checklist và việc lặp lại',
        description: 'Chia việc lớn thành các việc con. Khi hoàn thành việc lặp lại, lần hiện tại vẫn được giữ và ứng dụng tạo lần kế tiếp.',
        action: 'Đánh dấu việc con rồi hoàn thành hoặc bỏ qua lần này.',
        visual: _GuideVisual.todo,
        focusLabel: 'Checklist',
      ),
    ],
  ),
  _GuideModule(
    id: 'schedule',
    title: 'Thời khóa biểu',
    icon: Icons.calendar_month_outlined,
    permission: _GuidePermission.schedule,
    steps: [
      _GuideStep(
        title: 'Chọn chế độ Ngày, Tuần hoặc Tháng',
        description: 'Lịch hiển thị sự kiện và cả Todo có thời gian. Chọn góc nhìn phù hợp để tránh bỏ sót lịch.',
        action: 'Đổi chế độ xem rồi chuyển tới ngày cần kiểm tra.',
        visual: _GuideVisual.schedule,
        focusLabel: 'Chế độ xem',
      ),
      _GuideStep(
        title: 'Chỉ tạo lịch hẹn ở Thời khóa biểu',
        description: 'Việc có giờ đã tự hiện trên lịch, bạn không cần tạo thêm.',
        action: 'Tạo sự kiện, đặt giờ bắt đầu/kết thúc và nhắc trước.',
        visual: _GuideVisual.schedule,
        focusLabel: 'Sự kiện',
      ),
    ],
  ),
  _GuideModule(
    id: 'fitness',
    title: 'Rèn luyện',
    icon: Icons.fitness_center_outlined,
    permission: _GuidePermission.fitness,
    steps: [
      _GuideStep(
        title: 'Xem kỹ bài tập trước khi dùng',
        description: 'Xem nhóm cơ, dụng cụ, mô tả và ảnh trước khi chọn bài.',
        action: 'Mở bài tập để xem ảnh và hướng dẫn kỹ thuật.',
        visual: _GuideVisual.fitness,
        focusLabel: 'Chi tiết bài tập',
      ),
      _GuideStep(
        title: 'Tạo giáo án theo từng ngày',
        description: 'Mỗi ngày có danh sách bài, số hiệp, lần lặp, mức tạ và RIR. Kiểm tra ảnh để tránh chọn nhầm bài cùng tên.',
        action: 'Thêm ngày, chọn bài và nhập mục tiêu từng bài.',
        visual: _GuideVisual.fitness,
        focusLabel: 'Mục tiêu bài tập',
      ),
      _GuideStep(
        title: 'Ghi dữ liệu tập thực tế',
        description: 'Ghi từng hiệp để lịch sử và báo cáo đúng với buổi tập thật. Muốn tập lại buổi cũ, chọn “Tập lại buổi này” trong lịch sử: app mở buổi mới để bạn kiểm tra trước khi lưu.',
        action: 'Bắt đầu buổi tập (hoặc tập lại buổi cũ), ghi từng hiệp rồi hoàn thành.',
        visual: _GuideVisual.fitness,
        focusLabel: 'Hiệp đang tập',
      ),
    ],
  ),
  _GuideModule(
    id: 'health',
    title: 'Sức khỏe',
    icon: Icons.favorite_outline,
    permission: _GuidePermission.health,
    steps: [
      _GuideStep(
        title: 'Ghi đúng lượng thực phẩm',
        description: 'Chọn khẩu phần, gram hoặc ml cho từng món. Ăn giống hôm trước thì dùng “Sao chép bữa từ hôm trước” rồi sửa lại lượng nếu cần.',
        action: 'Thêm món (hoặc sao chép bữa cũ) đúng bữa, nhập lượng và kiểm tra dinh dưỡng.',
        visual: _GuideVisual.health,
        focusLabel: 'Bữa ăn & số lượng',
      ),
      _GuideStep(
        title: 'Xác nhận trạng thái cuối ngày',
        description: 'Chỉ ngày đã ghi đủ hoặc nhịn ăn mới được tính vào thống kê.',
        action: 'Rà soát nhật ký rồi xác nhận trạng thái ngày.',
        visual: _GuideVisual.health,
        focusLabel: 'Trạng thái ngày',
      ),
      _GuideStep(
        title: 'Theo dõi xu hướng dài hạn',
        description: 'Cập nhật chỉ số đều đặn để xu hướng chính xác hơn. Nhật ký ăn của ngày đang xem và chỉ số cơ thể đều xuất được CSV.',
        action: 'Đọc biểu đồ xu hướng thay vì kết luận từ một lần đo.',
        visual: _GuideVisual.health,
        focusLabel: 'Biểu đồ xu hướng',
      ),
    ],
  ),
  _GuideModule(
    id: 'quotes',
    title: 'Câu nói',
    icon: Icons.format_quote_outlined,
    permission: _GuidePermission.quote,
    steps: [
      _GuideStep(
        title: 'Lưu câu nói kèm nguồn',
        description: 'Ghi nội dung, tác giả, nguồn và thẻ để dễ tìm lại. Ứng dụng sẽ cảnh báo nếu câu tương tự đã có trong kho cá nhân.',
        action: 'Mở Kho câu nói, nhập nội dung rồi lưu.',
        visual: _GuideVisual.profile,
        focusLabel: 'Kho câu nói',
      ),
      _GuideStep(
        title: 'Xem câu nói ngẫu nhiên hằng ngày',
        description: 'Mỗi ngày một câu, hiện dưới lời chào ở Tổng quan và giống trên web. Câu nói xoay vòng qua các câu bạn đã bật.',
        action: 'Bật hiển thị hằng ngày cho những câu bạn muốn luân phiên.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Câu nói hôm nay',
      ),
    ],
  ),
  _GuideModule(
    id: 'journal',
    title: 'Nhật ký',
    icon: Icons.menu_book_outlined,
    permission: _GuidePermission.journal,
    steps: [
      _GuideStep(
        title: 'Bắt đầu từ một câu hỏi',
        description: 'Câu hỏi giữ nguyên trong ngày; bạn có thể đổi sang câu nhẹ hơn hoặc sâu hơn. Bài viết tự do mới có sẵn 4 đề mục gợi ý: biết ơn, niềm vui, điều chưa ổn, điều muốn cải thiện; sửa hoặc xóa tùy ý.',
        action: 'Mở Nhật ký → Hôm nay, viết vài dòng rồi nhấn Lưu.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Câu hỏi hôm nay',
      ),
      _GuideStep(
        title: 'Giữ nội dung riêng tư',
        description: 'Chỉ bạn đọc được Nhật ký. Bạn có thể khóa bằng PIN hoặc vân tay.',
        action: 'Nhấn biểu tượng Cài đặt trong Nhật ký để đặt giờ nhắc và khóa PIN.',
        visual: _GuideVisual.profile,
        focusLabel: 'Khóa Nhật ký',
      ),
    ],
  ),
  _GuideModule(
    id: 'finance',
    title: 'Tài chính',
    icon: Icons.account_balance_wallet_outlined,
    permission: _GuidePermission.finance,
    steps: [
      _GuideStep(
        title: 'Ghi nhận thu chi đúng tài khoản',
        description: 'Chọn loại, tài khoản, danh mục và số tiền. Chuyển khoản không tính vào thu chi. Khoản lặp lại thì nhấn “Lặp lại giao dịch” trên giao dịch cũ; danh sách đang hiển thị xuất được CSV.',
        action: 'Mở Tài chính → Giao dịch → Thêm giao dịch.',
        visual: _GuideVisual.profile,
        focusLabel: 'Thêm giao dịch',
      ),
      _GuideStep(
        title: 'Theo dõi ngân sách và khoản định kỳ',
        description: 'Ngân sách sẽ nhắc khi gần hết. Khoản định kỳ chờ bạn xác nhận.',
        action: 'Mở tab Kế hoạch để kiểm tra và xác nhận.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Kế hoạch tài chính',
      ),
    ],
  ),
  _GuideModule(
    id: 'music',
    title: 'Âm nhạc',
    icon: Icons.music_note_outlined,
    steps: [
      _GuideStep(
        title: 'Tập 15–20 phút mỗi ngày',
        description: 'Chọn ghi-ta hoặc sáo trúc C5, làm theo từng bước có đồng hồ riêng. Ghi lại buổi tập để xem chuỗi ngày, thống kê và BPM tốt nhất; lịch sử xuất được CSV.',
        action: 'Mở Thêm → Âm nhạc, tập theo từng bước rồi nhấn “Ghi buổi luyện tập”.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Bài tập hôm nay',
      ),
      _GuideStep(
        title: 'Đếm nhịp và lên dây bằng micro',
        description: 'Máy đếm nhịp giúp tập đều tay. Lên dây cần cho phép micro; âm thanh xử lý ngay trên máy, không gửi lên máy chủ và tự tắt khi rời màn hình.',
        action: 'Mở công cụ, cho phép micro, gảy hoặc thổi từng nốt và chỉnh đến khi đúng cao độ.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Đếm nhịp & lên dây',
      ),
    ],
  ),
  _GuideModule(
    id: 'assistant',
    title: 'AnCai PT',
    icon: Icons.smart_toy_outlined,
    permission: _GuidePermission.assistant,
    steps: [
      _GuideStep(
        title: 'Đồng ý trước khi dùng AI',
        description: 'Trợ lý chỉ dùng dữ liệu cần cho câu hỏi, sau khi bạn đồng ý.',
        action: 'Đọc nội dung quyền riêng tư rồi nhấn Tôi đồng ý.',
        visual: _GuideVisual.profile,
        focusLabel: 'Quyền riêng tư AI',
      ),
      _GuideStep(
        title: 'Xác nhận mọi thao tác',
        description: 'Mọi thay đổi chỉ thực hiện khi bạn xác nhận.',
        action: 'Kiểm tra tóm tắt rồi nhấn Xác nhận thực hiện.',
        visual: _GuideVisual.navigation,
        focusLabel: 'Thao tác đề xuất',
      ),
    ],
  ),
  _GuideModule(
    id: 'notifications',
    title: 'Thông báo',
    icon: Icons.notifications_outlined,
    steps: [
      _GuideStep(
        title: 'Theo dõi tin chưa đọc',
        description: 'Số trên biểu tượng là tin chưa đọc.',
        action: 'Mở Thông báo và nhấn nội dung cần xử lý.',
        visual: _GuideVisual.notifications,
        focusLabel: 'Tin chưa đọc',
      ),
      _GuideStep(
        title: 'Cho phép thông báo trên thiết bị',
        description: 'Nếu chưa thấy hộp xin quyền, vào Thêm → Quyền ứng dụng → Thông báo. Bạn có thể bật âm thanh trong cài đặt Android.',
        action: 'Nhấn “Cho phép” hoặc mở Cài đặt của hệ thống.',
        visual: _GuideVisual.profile,
        focusLabel: 'Quyền thông báo',
      ),
    ],
  ),
  _GuideModule(
    id: 'profile',
    title: 'Cá nhân',
    icon: Icons.person_outline,
    steps: [
      _GuideStep(
        title: 'Kiểm tra hồ sơ và quyền module',
        description: 'Hồ sơ hiện các mục bạn được dùng; Âm nhạc mở cho mọi tài khoản. Cần thêm thì nhờ admin. Bạn có thể tự đổi mật khẩu bất cứ lúc nào.',
        action: 'Mở Cá nhân để kiểm tra thông tin, nhấn “Đổi mật khẩu” khi cần và đăng xuất an toàn.',
        visual: _GuideVisual.profile,
        focusLabel: 'Danh sách quyền',
      ),
    ],
  ),
  _GuideModule(
    id: 'admin',
    title: 'Quản trị',
    icon: Icons.admin_panel_settings_outlined,
    permission: _GuidePermission.admin,
    steps: [
      _GuideStep(
        title: 'Cấp đúng quyền cho tài khoản',
        description: 'Tài khoản mới chưa bật Đặt cơm. Bạn chỉnh quyền, trạng thái và vai trò từng người.',
        action: 'Tìm đúng người dùng rồi bật các quyền được phê duyệt.',
        visual: _GuideVisual.admin,
        focusLabel: 'Công tắc quyền',
      ),
      _GuideStep(
        title: 'Điều phối menu cơm',
        description: 'Import menu, kiểm tra món, giá, ảnh và giờ chốt trước khi gửi thông báo. Cuối phiên hãy tổng hợp đúng menu/quán.',
        action: 'Kiểm tra menu rồi mới mở nhận đơn và thông báo.',
        visual: _GuideVisual.lunchMenu,
        focusLabel: 'Quy trình menu',
      ),
      _GuideStep(
        title: 'Gửi thông báo đúng người',
        description: 'Nội dung riêng nên gửi cho người cụ thể.',
        action: 'Xem lại đối tượng, nội dung và thời điểm trước khi gửi.',
        visual: _GuideVisual.admin,
        focusLabel: 'Nhóm nhận tin',
      ),
    ],
  ),
];

class _GuideIllustration extends StatelessWidget {
  const _GuideIllustration({required this.visual, required this.focusLabel});

  final _GuideVisual visual;
  final String focusLabel;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final target = _guideTarget(visual);
    return AspectRatio(
      aspectRatio: 1.6,
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [colors.surfaceContainerLow, colors.primaryContainer],
          ),
          border: Border.all(color: colors.outlineVariant),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 34, 14, 14),
                child: _MockScreen(visual: visual),
              ),
            ),
            Positioned(
              left: 12,
              top: 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: colors.surface.withValues(alpha: .92),
                  borderRadius: BorderRadius.circular(99),
                ),
                child: const Text(
                  'ẢNH MINH HỌA',
                  style: TextStyle(fontSize: 9, fontWeight: FontWeight.w800),
                ),
              ),
            ),
            Positioned.fill(
              child: IgnorePointer(
                child: CustomPaint(
                  painter: _ArrowPainter(colors.tertiary, target.center),
                ),
              ),
            ),
            Positioned.fill(
              child: IgnorePointer(
                child: Align(
                  alignment: target.alignment,
                  child: FractionallySizedBox(
                    widthFactor: target.width,
                    heightFactor: target.height,
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(color: colors.tertiary, width: 4),
                        boxShadow: [
                          BoxShadow(
                            color: colors.tertiary.withValues(alpha: .22),
                            spreadRadius: 6,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Positioned(
              right: 10,
              top: 9,
              child: Container(
                constraints: const BoxConstraints(maxWidth: 145),
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: colors.tertiary,
                  borderRadius: BorderRadius.circular(10),
                  boxShadow: const [
                    BoxShadow(blurRadius: 8, color: Colors.black26),
                  ],
                ),
                child: Text(
                  focusLabel,
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: colors.onTertiary,
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GuideTarget {
  const _GuideTarget(this.center, this.width, this.height);

  final Offset center;
  final double width;
  final double height;

  Alignment get alignment => Alignment(center.dx * 2 - 1, center.dy * 2 - 1);
}

_GuideTarget _guideTarget(_GuideVisual visual) => switch (visual) {
  _GuideVisual.navigation => const _GuideTarget(Offset(.23, .61), .31, .43),
  _GuideVisual.lunchMenu => const _GuideTarget(Offset(.37, .45), .57, .19),
  _GuideVisual.lunchDishes => const _GuideTarget(Offset(.37, .67), .57, .36),
  _GuideVisual.lunchCart => const _GuideTarget(Offset(.73, .65), .37, .40),
  _GuideVisual.lunchReview => const _GuideTarget(Offset(.63, .64), .56, .35),
  _GuideVisual.lunchPayment => const _GuideTarget(Offset(.47, .61), .68, .46),
  _GuideVisual.lunchHistory => const _GuideTarget(Offset(.43, .64), .66, .38),
  _GuideVisual.todo => const _GuideTarget(Offset(.43, .65), .66, .36),
  _GuideVisual.schedule => const _GuideTarget(Offset(.43, .57), .66, .46),
  _GuideVisual.fitness => const _GuideTarget(Offset(.60, .64), .55, .37),
  _GuideVisual.health => const _GuideTarget(Offset(.43, .61), .66, .43),
  _GuideVisual.notifications => const _GuideTarget(Offset(.43, .65), .66, .36),
  _GuideVisual.profile => const _GuideTarget(Offset(.43, .65), .66, .36),
  _GuideVisual.admin => const _GuideTarget(Offset(.43, .65), .66, .36),
};

class _MockScreen extends StatelessWidget {
  const _MockScreen({required this.visual});

  final _GuideVisual visual;

  @override
  Widget build(BuildContext context) {
    if (visual == _GuideVisual.lunchMenu ||
        visual == _GuideVisual.lunchDishes ||
        visual == _GuideVisual.lunchCart ||
        visual == _GuideVisual.lunchReview ||
        visual == _GuideVisual.lunchPayment ||
        visual == _GuideVisual.lunchHistory) {
      return _LunchGuideMock(visual: visual);
    }
    final color = Theme.of(context).colorScheme.primary;
    final (title, icon, rows) = switch (visual) {
      _GuideVisual.navigation => (
        'Thanh chức năng',
        Icons.apps_outlined,
        ['Tổng quan', 'Đặt cơm', 'Rèn luyện'],
      ),
      _GuideVisual.todo => (
        'Việc hôm nay',
        Icons.checklist,
        ['Chuẩn bị báo cáo', 'Họp lúc 15:00', 'Tập luyện'],
      ),
      _GuideVisual.schedule => (
        'Lịch tuần',
        Icons.calendar_month_outlined,
        ['Thứ Hai · Họp nhóm', 'Thứ Tư · Khám sức khỏe', 'Thứ Sáu · Báo cáo'],
      ),
      _GuideVisual.fitness => (
        'Buổi tập',
        Icons.fitness_center,
        ['Nhóm cơ & dụng cụ', '3 hiệp · 10 lần', '20 kg · RIR 2'],
      ),
      _GuideVisual.health => (
        'Sức khỏe hôm nay',
        Icons.favorite_outline,
        ['1.850 kcal', '102 g chất đạm', '1,8 lít nước'],
      ),
      _GuideVisual.notifications => (
        'Thông báo',
        Icons.notifications_outlined,
        ['Menu trưa đã mở', 'Nhắc lịch 15:00', 'Thanh toán đã duyệt'],
      ),
      _GuideVisual.profile => (
        'Quyền tài khoản',
        Icons.person_outline,
        ['Đặt cơm · Đã bật', 'Rèn luyện · Đã bật', 'Sức khỏe · Chưa bật'],
      ),
      _GuideVisual.admin => (
        'Quản trị',
        Icons.admin_panel_settings_outlined,
        ['Chọn người dùng', 'Bật quyền module', 'Kiểm tra & lưu'],
      ),
      _ => (
        'Đặt cơm',
        Icons.lunch_dining_outlined,
        ['Chọn menu & người nhận', 'Chọn đủ món', 'Xác nhận tổng tiền'],
      ),
    };
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(14),
        boxShadow: const [BoxShadow(blurRadius: 10, color: Colors.black12)],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 15,
                backgroundColor: color.withValues(alpha: .12),
                foregroundColor: color,
                child: Icon(icon, size: 17),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          ...rows.asMap().entries.map(
            (entry) => Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
              decoration: BoxDecoration(
                color: entry.key == 0
                    ? color.withValues(alpha: .1)
                    : Theme.of(context).colorScheme.surfaceContainerLow,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(entry.value, style: const TextStyle(fontSize: 10)),
            ),
          ),
        ],
      ),
    );
  }
}

class _LunchGuideMock extends StatelessWidget {
  const _LunchGuideMock({required this.visual});

  final _GuideVisual visual;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final title = switch (visual) {
      _GuideVisual.lunchMenu => 'Chọn menu & người nhận',
      _GuideVisual.lunchDishes => 'Chọn đủ món',
      _GuideVisual.lunchCart => 'Giỏ đặt cơm',
      _GuideVisual.lunchReview => 'Đánh giá món',
      _GuideVisual.lunchPayment => 'Nạp quỹ / Trả nợ',
      _GuideVisual.lunchHistory => 'Lịch sử & Sổ quỹ',
      _ => 'Đặt cơm',
    };
    final rows = switch (visual) {
      _GuideVisual.lunchMenu => [
        'Menu quán Vũ · Đang mở',
        'Người nhận: Tôi',
        'Cơm 2 món · 35.000 đ',
      ],
      _GuideVisual.lunchDishes => [
        '◉ Sườn ram',
        '◉ Trứng chiên',
        '○ Cá kho · ○ Rau xào',
      ],
      _GuideVisual.lunchCart => [
        'Tôi · Cơm 2 món',
        'Sườn ram + Trứng chiên',
        'Tổng: 35.000 đ · Đặt 1 phần',
      ],
      _GuideVisual.lunchReview => [
        'Sườn ram + Trứng chiên',
        '★★★★★',
        'Món vừa vị, giao đúng giờ · Lưu',
      ],
      _GuideVisual.lunchPayment => [
        'Nạp quỹ  |  Trả công nợ',
        'Số tiền: 100.000 đ · [ QR ]',
        'Gửi yêu cầu · Chờ admin duyệt',
      ],
      _GuideVisual.lunchHistory => [
        '03/09 · Đã đặt · 35.000 đ',
        '02/09 · Đã đặt · 35.000 đ',
        '01/09 · Hoàn đơn · +35.000 đ',
      ],
      _ => const <String>[],
    };
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: BorderRadius.circular(14),
        boxShadow: const [BoxShadow(blurRadius: 10, color: Colors.black12)],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 15,
                backgroundColor: colors.primaryContainer,
                foregroundColor: colors.primary,
                child: Icon(
                  visual == _GuideVisual.lunchPayment
                      ? Icons.qr_code_2
                      : visual == _GuideVisual.lunchReview
                      ? Icons.star_outline
                      : Icons.lunch_dining_outlined,
                  size: 17,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          ...rows.asMap().entries.map(
            (entry) => Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
              decoration: BoxDecoration(
                color: entry.key == 0
                    ? colors.primaryContainer.withValues(alpha: .55)
                    : colors.surfaceContainerLow,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                entry.value,
                style: TextStyle(
                  fontSize: 10,
                  fontWeight:
                      entry.key == 1 && visual == _GuideVisual.lunchReview
                      ? FontWeight.w900
                      : FontWeight.w500,
                  color: entry.key == 1 && visual == _GuideVisual.lunchReview
                      ? Colors.amber.shade700
                      : null,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ArrowPainter extends CustomPainter {
  const _ArrowPainter(this.color, this.target);

  final Color color;
  final Offset target;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 3
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    final start = Offset(size.width - 58, 40);
    final end = Offset(size.width * target.dx, size.height * target.dy);
    final path = Path()
      ..moveTo(start.dx, start.dy)
      ..cubicTo(
        math.max(end.dx + 38, size.width - 105),
        size.height * .34,
        math.min(end.dx + 45, size.width - 28),
        size.height * .58,
        end.dx,
        end.dy,
      );
    canvas.drawPath(path, paint);
    canvas.drawLine(end, Offset(end.dx - 10, end.dy - 9), paint);
    canvas.drawLine(end, Offset(end.dx + 7, end.dy - 11), paint);
  }

  @override
  bool shouldRepaint(covariant _ArrowPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.target != target;
}
