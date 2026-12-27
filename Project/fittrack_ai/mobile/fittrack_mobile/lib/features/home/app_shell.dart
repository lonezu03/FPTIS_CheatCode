import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:provider/provider.dart';

import '../../core/notifications/notification_center.dart';
import '../admin/admin_screen.dart';
import '../auth/auth_session.dart';
import '../fitness/fitness_screen.dart';
import '../fitness/workout_plans_screen.dart';
import '../fitness/nutrition_diary_tab.dart';
import '../catalog/catalog_screen.dart';
import 'mobile_menu_controller.dart';
import '../finance/finance_screen.dart';
import '../health/health_screen.dart';
import '../assistant/assistant_screen.dart';
import '../help/user_guide_sheet.dart';
import '../lunch/lunch_screen.dart';
import '../journal/journal_screen.dart';
import '../rentals/rentals_screen.dart';
import '../notifications/notifications_screen.dart';
import '../planner/planner_screen.dart';
import '../profile/profile_screen.dart';
import '../quotes/quote_screen.dart';
import 'dashboard_screen.dart';
import 'more_screen.dart';
import '../../core/network/api_client.dart';

class AppShell extends StatefulWidget {
  const AppShell({super.key});
  @override
  State<AppShell> createState() => _AppShellState();
}

class _Destination {
  const _Destination(
    this.label,
    this.icon,
    this.selectedIcon,
    this.page, {
    this.notification = false,
  });
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  final Widget page;
  final bool notification;
}

class _AppShellState extends State<AppShell> with WidgetsBindingObserver {
  int index = 0;
  String? selectedLabel;
  late final MobileMenuController menu;

  void _menuChanged() {
    if (!mounted) return;
    final user = context.read<AuthSession>().user;
    if (user == null) return;
    final destinations = _phoneDestinations(user);
    final previous = destinations.indexWhere((e) => e.label == selectedLabel);
    setState(() => index = previous < 0 ? 0 : previous);
  }

  Future<void> _openUserGuide() async {
    final session = context.read<AuthSession>();
    try {
      await session.refreshProfile();
    } catch (_) {
      // Hướng dẫn vẫn dùng quyền gần nhất đã lưu khi thiết bị mất mạng.
    }
    if (!mounted || session.user == null) return;
    await showUserGuideSheet(context, session.user!);
  }

  void _openNotifications() {
    unawaited(context.read<NotificationCenter>().refresh());
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) =>
            const Scaffold(body: SafeArea(child: NotificationsScreen())),
      ),
    );
  }

  @override
  void initState() {
    super.initState();
    const storage = FlutterSecureStorage();
    menu = MobileMenuController(
      context.read<ApiClient>(),
      readCache: () => storage.read(key: mobileMenuCacheKey),
      writeCache: (value) => storage.write(key: mobileMenuCacheKey, value: value),
    )..addListener(_menuChanged);
    unawaited(menu.load());
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _offerNotifications());
  }

  @override
  void dispose() {
    menu.removeListener(_menuChanged);
    menu.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(menu.load());
      unawaited(_refreshNotificationsOnResume());
    }
  }

  Future<void> _refreshNotificationsOnResume() async {
    final notifications = context.read<NotificationCenter>();
    try {
      await notifications.refreshPermissionStatus();
    } catch (_) {
      // The inbox should still refresh when the native permission API fails.
    }
    if (mounted) await notifications.refresh();
  }

  List<_Destination> _destinations(AuthUser user) => _configured([
    const _Destination(
      'Tổng quan',
      Icons.dashboard_outlined,
      Icons.dashboard,
      DashboardScreen(),
    ),
    if (user.lunchEnabled || user.isAdmin)
      const _Destination(
        'Đặt cơm',
        Icons.lunch_dining_outlined,
        Icons.lunch_dining,
        LunchScreen(),
      ),
    if (user.fitnessEnabled || user.isAdmin)
      _Destination(
        'Luyện tập',
        Icons.fitness_center_outlined,
        Icons.fitness_center,
        FitnessScreen(showNutrition: menu.allows('nutrition', user)),
      ),
    if (user.healthEnabled || user.isAdmin)
      const _Destination(
        'Sức khỏe',
        Icons.favorite_outline,
        Icons.favorite,
        HealthScreen(),
      ),
    if (user.todoEnabled || user.scheduleEnabled || user.isAdmin)
      _Destination(
        'Lịch & việc',
        Icons.event_note_outlined,
        Icons.event_note,
        PlannerScreen(user: user),
      ),
    if (user.quoteEnabled || user.isAdmin)
      const _Destination(
        'Câu nói',
        Icons.format_quote_outlined,
        Icons.format_quote,
        QuoteScreen(),
      ),
    if (user.journalEnabled || user.isAdmin)
      const _Destination(
        'Nhật ký',
        Icons.menu_book_outlined,
        Icons.menu_book,
        JournalScreen(),
      ),
    if (user.rentalEnabled || user.isAdmin)
      const _Destination(
        'Quản lý nhà trọ',
        Icons.apartment_outlined,
        Icons.apartment,
        RentalsScreen(),
      ),
    if (user.financeEnabled || user.isAdmin)
      const _Destination(
        'Tài chính',
        Icons.account_balance_wallet_outlined,
        Icons.account_balance_wallet,
        FinanceScreen(),
      ),
    if (user.chatbotEnabled || user.isAdmin)
      const _Destination(
        'AnCai PT',
        Icons.smart_toy_outlined,
        Icons.smart_toy,
        AssistantScreen(),
      ),
    if (user.fitnessEnabled || user.isAdmin) ...[
      const _Destination(
        'Giáo án',
        Icons.calendar_month_outlined,
        Icons.calendar_month,
        WorkoutPlansScreen(),
      ),
      const _Destination(
        'Kho bài tập',
        Icons.list_alt_outlined,
        Icons.list_alt,
        CatalogScreen(kind: 'EXERCISE'),
      ),
    ],
    if (user.healthEnabled || user.isAdmin) ...[
      const _Destination(
        'Nhật ký ăn uống',
        Icons.restaurant_menu_outlined,
        Icons.restaurant_menu,
        NutritionDiaryTab(),
      ),
      const _Destination(
        'Kho thực phẩm',
        Icons.restaurant_outlined,
        Icons.restaurant,
        CatalogScreen(kind: 'FOOD'),
      ),
    ],
    const _Destination(
      'Thông báo',
      Icons.notifications_outlined,
      Icons.notifications,
      NotificationsScreen(),
      notification: true,
    ),
    if (user.isAdmin)
      const _Destination(
        'Quản trị',
        Icons.admin_panel_settings_outlined,
        Icons.admin_panel_settings,
        AdminScreen(),
      ),
    const _Destination(
      'Cá nhân',
      Icons.person_outline,
      Icons.person,
      ProfileScreen(),
    ),
  ], user);

  String? _moduleKey(String label) => const <String, String>{
    'Tổng quan': 'dashboard',
    'Đặt cơm': 'lunch',
    'Luyện tập': 'fitness',
    'Sức khỏe': 'health',
    'Lịch & việc': 'planner',
    'Câu nói': 'quotes',
    'Nhật ký': 'journal',
    'Quản lý nhà trọ': 'rentals',
    'Tài chính': 'finance',
    'AnCai PT': 'assistant',
    'Giáo án': 'workoutPlans',
    'Kho bài tập': 'exercises',
    'Kho thực phẩm': 'foods',
    'Nhật ký ăn uống': 'nutrition',
  }[label];

  List<_Destination> _configured(List<_Destination> input, AuthUser user) {
    final modules =
        input
            .where(
              (e) =>
                  _moduleKey(e.label) != null &&
                  menu.allows(_moduleKey(e.label)!, user),
            )
            .toList()
          ..sort(
            (a, b) => menu
                .order(_moduleKey(a.label)!)
                .compareTo(menu.order(_moduleKey(b.label)!)),
          );
    return [...modules, ...input.where((e) => _moduleKey(e.label) == null)];
  }

  List<_Destination> _phoneDestinations(AuthUser user) {
    final primaryModules = _destinations(user)
        .where((e) => _moduleKey(e.label) != null)
        .take(4)
        .toList();
    final rentalIndex = primaryModules.indexWhere(
      (e) => _moduleKey(e.label) == 'rentals',
    );
    return [
      ...primaryModules,
      if (primaryModules.isEmpty)
        const _Destination(
          'Cá nhân',
          Icons.person_outline,
          Icons.person,
          ProfileScreen(),
        ),
      _Destination(
        'Thêm',
        Icons.apps_outlined,
        Icons.apps,
        MoreScreen(
          user: user,
          menu: menu,
          onOpenRentals: rentalIndex < 0
              ? null
              : () => setState(() {
                  index = rentalIndex;
                  selectedLabel = primaryModules[rentalIndex].label;
                }),
        ),
        notification: true,
      ),
    ];
  }

  Future<void> _offerNotifications() async {
    final notifications = context.read<NotificationCenter>();
    final enabled = await notifications.refreshPermissionStatus();
    if (enabled || !mounted) return;
    final accepted = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (context) => AlertDialog(
        icon: const Icon(Icons.notifications_active_outlined, size: 42),
        title: const Text('Bật thông báo AnCai?'),
        content: const Text(
          'Nhận menu cơm, lời nhắc và tin mới ngay trên điện thoại.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Để sau'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Tiếp tục'),
          ),
        ],
      ),
    );
    if (accepted != true || !mounted) return;
    final granted = await notifications.requestPermission();
    if (!granted && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Quyền thông báo đang bị tắt. Bạn có thể bật trong Cài đặt.',
          ),
          action: SnackBarAction(
            label: 'Mở cài đặt',
            onPressed: notifications.openPermissionSettings,
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthSession>().user!;
    final unreadCount = context.watch<NotificationCenter>().unreadCount;
    final wide = MediaQuery.sizeOf(context).width >= 760;
    final destinations = _phoneDestinations(user);
    if (index >= destinations.length) index = 0;
    final content = IndexedStack(
      index: index,
      children: destinations
          .map(
            (item) => KeyedSubtree(key: ValueKey(item.label), child: item.page),
          )
          .toList(),
    );
    return ChangeNotifierProvider.value(
      value: menu,
      child: Scaffold(
        appBar: AppBar(
          title: Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: Theme.of(context).colorScheme.primary,
                foregroundColor: Colors.white,
                backgroundImage: const AssetImage(
                  'assets/branding/app_icon_master.png',
                ),
              ),
              const SizedBox(width: 10),
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'AnCai',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                  ),
                  Text(
                    'Sống khỏe mỗi ngày',
                    style: TextStyle(fontSize: 11, color: Colors.black54),
                  ),
                ],
              ),
            ],
          ),
          actions: [
            IconButton(
              tooltip: 'Thông báo',
              onPressed: _openNotifications,
              icon: unreadCount > 0
                  ? Badge(
                      label: Text(unreadCount > 99 ? '99+' : '$unreadCount'),
                      child: const Icon(Icons.notifications_outlined),
                    )
                  : const Icon(Icons.notifications_outlined),
            ),
            IconButton(
              tooltip: 'Hướng dẫn sử dụng',
              onPressed: _openUserGuide,
              icon: const Icon(Icons.help_outline_rounded),
            ),
            Padding(
              padding: const EdgeInsets.only(right: 12),
              child: Tooltip(
                message: user.fullName,
                child: CircleAvatar(
                  radius: 17,
                  child: Text(
                    _initials(user.fullName),
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        body: wide
            ? Row(
                children: [
                  NavigationRail(
                    selectedIndex: index,
                    onDestinationSelected: (value) => setState(() {
                      index = value;
                      selectedLabel = destinations[value].label;
                    }),
                    labelType: NavigationRailLabelType.all,
                    destinations: destinations
                        .map(
                          (item) => NavigationRailDestination(
                            icon: _destinationIcon(item, false, unreadCount),
                            selectedIcon: _destinationIcon(
                              item,
                              true,
                              unreadCount,
                            ),
                            label: Text(item.label),
                          ),
                        )
                        .toList(),
                  ),
                  const VerticalDivider(width: 1),
                  Expanded(child: content),
                ],
              )
            : content,
        bottomNavigationBar: wide
            ? null
            : NavigationBar(
                selectedIndex: index,
                onDestinationSelected: (value) => setState(() {
                  index = value;
                  selectedLabel = destinations[value].label;
                }),
                destinations: destinations
                    .map(
                      (item) => NavigationDestination(
                        icon: _destinationIcon(item, false, unreadCount),
                        selectedIcon: _destinationIcon(item, true, unreadCount),
                        label: item.label,
                      ),
                    )
                    .toList(),
              ),
      ),
    );
  }

  Widget _destinationIcon(
    _Destination destination,
    bool selected,
    int unreadCount,
  ) {
    final icon = Icon(selected ? destination.selectedIcon : destination.icon);
    if (!destination.notification || unreadCount <= 0) return icon;
    return Badge(
      label: Text(unreadCount > 99 ? '99+' : unreadCount.toString()),
      child: icon,
    );
  }

  String _initials(String name) => name
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .take(2)
      .map((part) => part[0].toUpperCase())
      .join();
}
