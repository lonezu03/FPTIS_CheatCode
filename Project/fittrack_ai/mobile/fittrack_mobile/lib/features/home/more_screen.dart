import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/notifications/notification_center.dart';
import '../../core/widgets/common_widgets.dart';
import '../admin/admin_screen.dart';
import '../auth/auth_session.dart';
import '../help/user_guide_sheet.dart';
import '../notifications/notifications_screen.dart';
import '../profile/profile_screen.dart';
import '../quotes/quote_screen.dart';
import '../journal/journal_screen.dart';
import '../rentals/rentals_screen.dart';
import '../finance/finance_screen.dart';
import '../assistant/assistant_screen.dart';
import '../fitness/fitness_screen.dart';
import '../fitness/workout_plans_screen.dart';
import '../fitness/nutrition_diary_tab.dart';
import '../catalog/catalog_screen.dart';
import '../admin/mobile_menu_settings_screen.dart';
import 'dashboard_screen.dart';
import 'mobile_menu_controller.dart';
import '../health/health_screen.dart';
import '../lunch/lunch_screen.dart';
import '../planner/planner_screen.dart';
import '../nutrition_planning/meal_planning_screen.dart';
import '../personal_tracking/personal_tracking_screen.dart';
import '../finance/savings_goals_screen.dart';
import '../sharing/template_sharing_screen.dart';
import '../nutrition_planning/pantry_screen.dart';
import '../nutrition_planning/purchase_prices_screen.dart';
import '../finance/shared_expenses_screen.dart';
import '../fitness/training_comparison_screen.dart';
import '../planner/focus_screen.dart';
import '../personal_tracking/monthly_report_screen.dart';
import '../music/music_screen.dart';

class MoreScreen extends StatefulWidget {
  const MoreScreen({
    super.key,
    required this.user,
    required this.menu,
    this.onOpenRentals,
  });

  final AuthUser user;
  final MobileMenuController menu;
  final VoidCallback? onOpenRentals;

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

/// Everyday words people type for a page whose title says it differently
/// (accents are stripped before matching, so either spelling works).
const _searchAliases = <String, String>{
  'Âm nhạc': 'guitar ghita ghi ta đàn sáo trúc flute luyện ngón hợp âm đếm nhịp metronome lên dây tuner',
  'Đặt cơm': 'cơm trưa menu trưa ăn trưa',
  'Luyện tập': 'tập gym buổi tập workout',
  'Sức khỏe': 'cân nặng chỉ số cơ thể huyết áp',
  'Lịch & việc': 'việc cần làm todo deadline lịch hẹn nhắc việc',
  'Câu nói': 'trích dẫn quote',
  'Tài chính': 'chi tiêu thu chi tiền giao dịch ngân sách',
  'Nhật ký': 'nhật kí viết cảm xúc',
  'Quản lý nhà trọ': 'đặc biệt nhà mây khu trọ phòng trọ khách thuê hợp đồng điện nước hóa đơn thanh toán công nợ',
  'AnCai PT': 'trợ lý chatbot hỏi đáp',
  'Giáo án': 'kế hoạch tập lịch tập',
  'Nhật ký ăn uống': 'calo calories bữa ăn dinh dưỡng',
  'Mục tiêu tiết kiệm': 'tiết kiệm để dành',
  'Chi tiêu chung': 'chia tiền góp tiền',
  'Giấc ngủ & phục hồi': 'ngủ nghỉ ngơi',
  'Thói quen': 'habit',
};

class _MoreScreenState extends State<MoreScreen> {
  AuthUser get user => widget.user;
  MobileMenuController get menu => widget.menu;
  String query = '';

  String _normalized(String value) {
    var result = value.toLowerCase().trim().replaceAll('đ', 'd');
    const accents = {
      'a': '[àáảãạăằắẳẵặâầấẩẫậ]',
      'e': '[èéẻẽẹêềếểễệ]',
      'i': '[ìíỉĩị]',
      'o': '[òóỏõọôồốổỗộơờớởỡợ]',
      'u': '[ùúủũụưừứửữự]',
      'y': '[ỳýỷỹỵ]',
    };
    for (final entry in accents.entries) {
      result = result.replaceAll(RegExp(entry.value), entry.key);
    }
    return result;
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: menu,
    builder: (context, _) => _buildContent(context),
  );

  Widget _buildContent(BuildContext context) {
    final user = context.watch<AuthSession>().user ?? this.user;
    final notifications = context.watch<NotificationCenter>();
    final permissionGranted = notifications.permissionGranted == true;
    final modules = [
      ..._moduleTiles(context, user),
      ..._extensionTiles(context, user),
    ];
    final words = _normalized(query)
        .split(RegExp(r'\s+'))
        .where((word) => word.isNotEmpty);
    final results = modules.whereType<ListTile>().where((tile) {
      final label = tile.title;
      if (label is! Text) return false;
      final title = label.data ?? '';
      final haystack = _normalized('$title ${_searchAliases[title] ?? ''}');
      return words.every(haystack.contains);
    }).toList();
    return RefreshIndicator(
      onRefresh: menu.load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(18),
        children: [
          const PageIntro(title: 'Thêm'),
          const SizedBox(height: 16),
          TextField(
            decoration: const InputDecoration(
              labelText: 'Tìm chức năng',
              prefixIcon: Icon(Icons.search),
            ),
            onChanged: (value) => setState(() => query = value),
          ),
          const SizedBox(height: 12),
          if (menu.loading) const LinearProgressIndicator(),
          if (menu.error != null)
            Card(
              child: ListTile(
                title: const Text('Chưa làm mới được menu app'),
                subtitle: Text(displayError(menu.error!)),
                trailing: IconButton(
                  tooltip: 'Thử lại',
                  onPressed: menu.load,
                  icon: const Icon(Icons.refresh),
                ),
              ),
            ),
          if (words.isNotEmpty)
            Card(
              child: Column(
                children: results.isEmpty
                    ? [
                        const ListTile(
                          title: Text('Không tìm thấy chức năng phù hợp.'),
                        ),
                      ]
                    : results,
              ),
            ),
          if (words.isEmpty)
            Card(
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.notifications_outlined),
                    ),
                    title: const Text('Thông báo'),
                    subtitle: Text(
                      notifications.unreadCount == 0
                          ? 'Không có thông báo chưa đọc'
                          : '${notifications.unreadCount} thông báo chưa đọc',
                    ),
                    trailing: notifications.unreadCount > 0
                        ? Badge(
                            label: Text(
                              notifications.unreadCount > 99
                                  ? '99+'
                                  : notifications.unreadCount.toString(),
                            ),
                          )
                        : const Icon(Icons.chevron_right),
                    onTap: () => _open(
                      context,
                      title: 'Thông báo',
                      page: const NotificationsScreen(),
                    ),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.help_outline_rounded),
                    ),
                    title: const Text('Hướng dẫn sử dụng'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () async {
                      final session = context.read<AuthSession>();
                      try {
                        await session.refreshProfile();
                      } catch (_) {
                        // Dùng quyền gần nhất đã lưu nếu đang mất mạng.
                      }
                      if (!context.mounted || session.user == null) return;
                      await showUserGuideSheet(context, session.user!);
                    },
                  ),
                  ...modules,
                  if (user.isAdmin) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const CircleAvatar(
                        child: Icon(Icons.dashboard_customize_outlined),
                      ),
                      title: const Text('Sắp xếp menu app'),
                      subtitle: const Text('Áp dụng cho mọi tài khoản'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                          builder: (_) => MobileMenuSettingsScreen(menu: menu),
                        ),
                      ),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const CircleAvatar(
                        child: Icon(Icons.admin_panel_settings_outlined),
                      ),
                      title: const Text('Quản trị'),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => _open(
                        context,
                        title: 'Quản trị',
                        page: const AdminScreen(),
                      ),
                    ),
                  ],
                  const Divider(height: 1),
                  ListTile(
                    leading: const CircleAvatar(
                      child: Icon(Icons.person_outline),
                    ),
                    title: const Text('Cá nhân'),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => _open(
                      context,
                      title: 'Cá nhân',
                      page: const ProfileScreen(),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Quyền ứng dụng',
                    style: Theme.of(context).textTheme.titleMedium
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 12),
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(
                      permissionGranted
                          ? Icons.notifications_active_outlined
                          : Icons.notifications_off_outlined,
                      color: permissionGranted
                          ? Theme.of(context).colorScheme.primary
                          : Theme.of(context).colorScheme.error,
                    ),
                    title: const Text('Thông báo'),
                    subtitle: Text(permissionGranted ? 'Đã bật' : 'Chưa bật'),
                    trailing: TextButton(
                      onPressed: () async {
                        if (permissionGranted) {
                          await notifications.openPermissionSettings();
                        } else {
                          final granted = await notifications
                              .requestPermission();
                          if (!granted && context.mounted) {
                            await notifications.openPermissionSettings();
                          }
                        }
                      },
                      child: Text(permissionGranted ? 'Cài đặt' : 'Cho phép'),
                    ),
                  ),
                  const Divider(height: 20),
                  const ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.folder_open_outlined),
                    title: Text('Tệp trên thiết bị'),
                    subtitle: Text('Chỉ đọc tệp bạn tự chọn.'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _moduleTiles(BuildContext context, AuthUser user) {
    final pages = <String, (IconData, Widget)>{
      'dashboard': (Icons.dashboard_outlined, const DashboardScreen()),
      'lunch': (Icons.lunch_dining_outlined, const LunchScreen()),
      'fitness': (
        Icons.fitness_center_outlined,
        FitnessScreen(showNutrition: menu.allows('nutrition', user)),
      ),
      'nutrition': (Icons.restaurant_menu_outlined, const NutritionDiaryTab()),
      'health': (Icons.favorite_outline, const HealthScreen()),
      'planner': (Icons.event_note_outlined, PlannerScreen(user: user)),
      'quotes': (Icons.format_quote_outlined, const QuoteScreen()),
      'finance': (Icons.account_balance_wallet_outlined, const FinanceScreen()),
      'journal': (Icons.menu_book_outlined, const JournalScreen()),
      'rentals': (Icons.apartment_outlined, const RentalsScreen(showTitle: false)),
      'assistant': (Icons.smart_toy_outlined, const AssistantScreen()),
      'workoutPlans': (
        Icons.calendar_month_outlined,
        const WorkoutPlansScreen(),
      ),
      'exercises': (
        Icons.list_alt_outlined,
        const CatalogScreen(kind: 'EXERCISE'),
      ),
      'foods': (Icons.restaurant_outlined, const CatalogScreen(kind: 'FOOD')),
    };
    return [
      for (final entry in menu.modules)
        if (menu.allows(entry['key'] as String, user)) ...[
          const Divider(height: 1),
          ListTile(
            leading: CircleAvatar(child: Icon(pages[entry['key']]!.$1)),
            title: Text(mobileModuleLabels[entry['key']]!),
            subtitle: entry['key'] == 'rentals' ? const Text('Đặc biệt') : null,
            trailing: const Icon(Icons.chevron_right),
            onTap: () {
              final key = entry['key'] as String;
              if (key == 'rentals' && widget.onOpenRentals != null) {
                widget.onOpenRentals!();
                return;
              }
              final page = pages[key]!.$2;
              if (const ['exercises', 'foods'].contains(key)) {
                Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => ChangeNotifierProvider.value(
                      value: menu,
                      child: AnimatedBuilder(
                        animation: menu,
                        builder: (c, _) =>
                            menu.allows(
                              key,
                              c.watch<AuthSession>().user ?? user,
                            )
                            ? page
                            : Scaffold(
                                appBar: AppBar(
                                  title: const Text('Module đã ẩn'),
                                ),
                                body: const Center(
                                  child: Text(
                                    'Admin đã ẩn module này khỏi app.',
                                  ),
                                ),
                              ),
                      ),
                    ),
                  ),
                );
              } else {
                _open(
                  context,
                  title: mobileModuleLabels[key]!,
                  page: page,
                  moduleKey: key,
                );
              }
            },
          ),
        ],
    ];
  }

  List<Widget> _extensionTiles(BuildContext context, AuthUser user) {
    final entries = <(String, String, IconData, Widget)>[
      ('', 'Âm nhạc', Icons.music_note_outlined, const MusicScreen()),
      if (menu.allows('fitness', user))
        (
          'fitness',
          'Mục tiêu luyện tập',
          Icons.flag_outlined,
          const PersonalTrackingScreen(kind: 'WORKOUT'),
        ),
      if (menu.allows('fitness', user))
        (
          'fitness',
          'So sánh luyện tập',
          Icons.query_stats,
          const TrainingComparisonScreen(),
        ),
      if (menu.allows('nutrition', user))
        (
          'nutrition',
          'Thực đơn & danh sách mua',
          Icons.shopping_basket_outlined,
          const MealPlanningScreen(),
        ),
      if (menu.allows('health', user)) ...[
        (
          'health',
          'Thực phẩm đang có',
          Icons.kitchen_outlined,
          const PantryScreen(),
        ),
        if (menu.allows('finance', user))
          (
            'health',
            'Giá mua & chi phí thực đơn',
            Icons.price_check,
            const PurchasePricesScreen(),
          ),
        (
          'health',
          'Mục tiêu sức khỏe',
          Icons.flag_outlined,
          const PersonalTrackingScreen(),
        ),
        (
          'health',
          'Giấc ngủ & phục hồi',
          Icons.bedtime_outlined,
          const PersonalTrackingScreen(section: 'recovery'),
        ),
      ],
      if (menu.allows('planner', user) && (user.isAdmin || user.todoEnabled))
        (
          'planner',
          'Thói quen',
          Icons.checklist,
          const PersonalTrackingScreen(section: 'habits'),
        ),
      if (menu.allows('planner', user) && (user.isAdmin || user.todoEnabled))
        (
          'planner',
          'Chế độ tập trung',
          Icons.timer_outlined,
          const FocusScreen(),
        ),
      if (menu.allows('finance', user))
        (
          'finance',
          'Mục tiêu tiết kiệm',
          Icons.savings_outlined,
          const SavingsGoalsScreen(),
        ),
      if (menu.allows('finance', user))
        (
          'finance',
          'Chi tiêu chung',
          Icons.people_outline,
          const SharedExpensesScreen(),
        ),
      if (menu.allows('fitness', user) ||
          menu.allows('nutrition', user) ||
          menu.allows('finance', user) ||
          (menu.allows('planner', user) && (user.isAdmin || user.todoEnabled)))
        (
          '',
          'Báo cáo cá nhân theo tháng',
          Icons.summarize_outlined,
          const MonthlyReportScreen(),
        ),
      if (menu.allows('workoutPlans', user) || menu.allows('nutrition', user))
        (
          menu.allows('workoutPlans', user) ? 'workoutPlans' : 'nutrition',
          'Chia sẻ bản mẫu',
          Icons.share_outlined,
          const TemplateSharingScreen(),
        ),
    ];
    return [
      for (final entry in entries) ...[
        const Divider(height: 1),
        ListTile(
          leading: CircleAvatar(child: Icon(entry.$3)),
          title: Text(entry.$2),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => _open(
            context,
            title: entry.$2,
            page: entry.$4,
            moduleKey: entry.$1.isEmpty ? null : entry.$1,
            additionalAccess: entry.$4 is PurchasePricesScreen
                ? (current) => menu.allows('finance', current)
                : entry.$4 is FocusScreen ||
                      (entry.$4 is PersonalTrackingScreen &&
                          (entry.$4 as PersonalTrackingScreen).section ==
                              'habits')
                ? (current) => current.isAdmin || current.todoEnabled
                : null,
          ),
        ),
      ],
    ];
  }

  void _open(
    BuildContext context, {
    required String title,
    required Widget page,
    String? moduleKey,
    bool Function(AuthUser)? additionalAccess,
  }) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ChangeNotifierProvider.value(
          value: menu,
          child: AnimatedBuilder(
            animation: menu,
            builder: (c, _) {
              final current = c.watch<AuthSession>().user;
              final visible =
                  current != null &&
                  (moduleKey == null || menu.allows(moduleKey, current)) &&
                  (additionalAccess?.call(current) ?? true);
              if (visible &&
                  (page is PersonalTrackingScreen ||
                      page is TrainingComparisonScreen ||
                      page is MealPlanningScreen ||
                      page is PantryScreen ||
                      page is PurchasePricesScreen ||
                      page is SavingsGoalsScreen ||
                      page is SharedExpensesScreen ||
                      page is TemplateSharingScreen ||
                      page is MusicScreen)) {
                // These destinations own their Scaffold and AppBar. Wrapping
                // them creates a second title bar and back button.
                return page;
              }
              return Scaffold(
                appBar: AppBar(title: Text(title)),
                body: !visible
                    ? const Center(
                        child: Text('Admin đã ẩn module này khỏi app.'),
                      )
                    : page is FitnessScreen
                    ? FitnessScreen(
                        showNutrition: menu.allows('nutrition', current),
                      )
                    : page,
              );
            },
          ),
        ),
      ),
    );
  }
}
