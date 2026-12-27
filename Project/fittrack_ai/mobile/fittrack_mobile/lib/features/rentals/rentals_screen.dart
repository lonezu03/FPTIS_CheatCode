import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/network/api_client.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_session.dart';
import 'rental_action.dart';
import 'rental_data.dart';
import 'rental_editor.dart';
import 'rental_panels.dart';

class RentalsScreen extends StatelessWidget {
  const RentalsScreen({super.key, this.showTitle = true});
  final bool showTitle;

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthSession>().user;
    if (user == null || !(user.isAdmin || user.rentalEnabled)) {
      return const Center(
        child: Text('Bạn chưa được cấp quyền Quản lý nhà trọ.'),
      );
    }
    return _Rentals(
      key: ValueKey(user.id),
      userId: user.id,
      showTitle: showTitle,
    );
  }
}

class _Rentals extends StatefulWidget {
  const _Rentals({super.key, required this.userId, required this.showTitle});
  final String userId;
  final bool showTitle;
  @override
  State<_Rentals> createState() => _RentalsState();
}

class _RentalsState extends State<_Rentals> with WidgetsBindingObserver {
  ApiClient get api => context.read<ApiClient>();
  List<RentalRow> properties = [];
  RentalWorkspace? workspace;
  String? propertyId;
  String section = 'overview';
  String month = isoDate(DateTime.now().toUtc().add(const Duration(hours: 7)))
      .substring(0, 7);
  CancelToken? request;
  bool loading = true;
  Object? error;
  int generation = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) load();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    request?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        ModalRoute.of(context)?.isCurrent == true) {
      unawaited(load());
    }
  }

  Future<void> load({String? site, String? period}) async {
    final serial = ++generation;
    request?.cancel();
    final token = request = CancelToken();
    setState(() {
      loading = true;
      error = null;
      if ((site != null && propertyId != site) ||
          (period != null && month != period)) {
        workspace = null;
      }
      if (site != null && site != propertyId) section = 'overview';
      if (site != null && properties.any((p) => p['id'] == site)) {
        propertyId = site;
      }
      month = period ?? month;
    });
    try {
      final portfolio = await api.get('/rentals', cancelToken: token);
      if (!mounted || serial != generation) return;
      if (portfolio is! Map || portfolio['userId'] != widget.userId) {
        throw const FormatException(
          'Hãy kiểm tra lại tài khoản đang đăng nhập.',
        );
      }
      final list = rentalRows(portfolio['properties']);
      final requested = site ?? propertyId;
      final String? id = list.any((p) => p['id'] == requested)
          ? requested
          : list.firstOrNull?['id'];
      RentalWorkspace? next;
      if (id != null) {
        final raw = await api.get(
          '/rentals/$id',
          queryParameters: {'month': month},
          cancelToken: token,
        );
        if (!mounted || serial != generation) return;
        next = RentalWorkspace(RentalRow.from(raw));
        if (next.id != id || next.month != month) {
          throw const FormatException(
            'Dữ liệu không khớp với khu trọ và kỳ thu.',
          );
        }
      }
      setState(() {
        if (id != requested || next?.tabs.containsKey(section) != true) {
          section = 'overview';
        }
        properties = list;
        propertyId = id;
        workspace = next;
      });
    } catch (e) {
      if (mounted && serial == generation) {
        setState(() {
          error = e;
          workspace = null;
          properties = [];
        });
      }
    } finally {
      if (mounted && serial == generation) setState(() => loading = false);
    }
  }

  Future<void> myCode() async {
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Mã tài khoản AnCai'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Chỉ gửi mã này cho chủ trọ bạn tin cậy để liên kết tài khoản thuê hoặc nhân viên.',
            ),
            const SizedBox(height: 12),
            SelectableText(widget.userId),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Đóng'),
          ),
          FilledButton.icon(
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: widget.userId));
              if (c.mounted) Navigator.pop(c);
              if (mounted) showMessage(context, 'Đã sao chép mã.');
            },
            icon: const Icon(Icons.copy),
            label: const Text('Sao chép mã'),
          ),
        ],
      ),
    );
  }

  Future<void> open(
    RentalTask task, {
    RentalRow? item,
    String? roomId,
    String? tenantId,
  }) async {
    if (loading) return;
    final action = RentalAction(
      task,
      workspace,
      item: item,
      roomId: roomId,
      tenantId: tenantId,
    );
    final result = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => RentalEditor(action: action, userId: widget.userId),
    );
    if (!mounted || result == null) return;
    final text = switch (task) {
      RentalTask.payment =>
        workspace?.renter == true
            ? 'Đã gửi yêu cầu xác nhận.'
            : 'Đã ghi nhận tiền.',
      RentalTask.approve => 'Đã duyệt giao dịch.',
      RentalTask.reject => 'Đã từ chối yêu cầu.',
      RentalTask.notice => 'Đã gửi thông báo.',
      RentalTask.invoice => 'Đã lập hóa đơn.',
      _ => 'Đã lưu thay đổi.',
    };
    showMessage(context, text);
    await load(
      site: task == RentalTask.property && result.isNotEmpty ? result : null,
    );
  }

  Future<void> remove(String path, String label) async {
    final id = propertyId;
    if (loading || id == null) return;
    final revoke = path.startsWith('/staff/');
    final accepted = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(revoke ? 'Thu hồi quyền nhân viên?' : 'Xóa $label?'),
        content: Text(
          revoke
              ? '$label sẽ mất quyền truy cập khu trọ này.'
              : 'Thao tác này không thể hoàn tác.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: const Text('Hủy'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(revoke ? 'Thu hồi' : 'Xóa'),
          ),
        ],
      ),
    );
    if (!mounted || accepted != true || propertyId != id) return;
    try {
      await api.delete('/rentals/$id$path');
      if (!mounted) return;
      showMessage(context, revoke ? 'Đã thu hồi quyền.' : 'Đã xóa $label.');
      await load();
    } catch (e) {
      if (mounted) showMessage(context, displayError(e), error: true);
    }
  }

  Future<void> readNotice(String id) async {
    if (loading) return;
    try {
      await api.post('/rentals/$propertyId/notices/$id/read');
      if (mounted) await load();
    } catch (e) {
      if (mounted) showMessage(context, displayError(e), error: true);
    }
  }

  void shift(int by) {
    final date = DateTime.parse('$month-01');
    final target = DateTime(date.year, date.month + by);
    if (target.year > 0 && target.year <= 9999) {
      load(period: isoDate(target).substring(0, 7));
    }
  }

  Future<void> pickMonth() async {
    final date = await showDatePicker(
      context: context,
      initialDate: DateTime.parse('$month-01'),
      firstDate: DateTime(1),
      lastDate: DateTime(9999, 12, 31),
      helpText: 'Chọn một ngày trong kỳ thu',
      confirmText: 'Chọn',
      cancelText: 'Hủy',
    );
    if (mounted && date != null) {
      await load(period: isoDate(date).substring(0, 7));
    }
  }

  @override
  Widget build(BuildContext context) {
    final data = workspace;
    if (error != null) {
      return ErrorView(message: displayError(error!), onRetry: load);
    }
    if (properties.isEmpty && loading) {
      return const LoadingView(label: 'Đang tải nhà trọ…');
    }
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 48),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (widget.showTitle) const PageIntro(title: 'Quản lý nhà trọ'),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            spacing: 8,
            runSpacing: 4,
            children: [
              OutlinedButton.icon(
                onPressed: myCode,
                icon: const Icon(Icons.badge_outlined),
                label: const Text('Mã của tôi'),
              ),
              if (properties.isNotEmpty)
                FilledButton.icon(
                  onPressed: loading ? null : () => open(RentalTask.property),
                  icon: const Icon(Icons.add),
                  label: const Text('Thêm khu'),
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (properties.isEmpty) ...[
            const EmptyView(
              icon: Icons.apartment_outlined,
              title: 'Chưa có khu trọ',
              subtitle: 'Tạo khu để thêm phòng và hợp đồng. Nếu bạn là nhân viên hoặc người thuê, hãy gửi mã AnCai của bạn cho chủ trọ.',
            ),
            FilledButton.icon(
              onPressed: () => open(RentalTask.property),
              icon: const Icon(Icons.add),
              label: const Text('Tạo khu trọ'),
            ),
          ] else ...[
            DropdownButtonFormField<String>(
              key: ValueKey(propertyId),
              initialValue: propertyId,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Khu trọ'),
              items: [
                for (final site in properties)
                  DropdownMenuItem<String>(
                    value: site['id'],
                    child: Text(
                      '${site['name']} · ${rentalRoles[site['role']]}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: loading
                  ? null
                  : (v) {
                      if (v != null) load(site: v);
                    },
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                IconButton(
                  onPressed: () => shift(-1),
                  tooltip: 'Tháng trước',
                  icon: const Icon(Icons.chevron_left),
                ),
                Flexible(
                  child: TextButton.icon(
                    onPressed: pickMonth,
                    icon: const Icon(Icons.calendar_month_outlined),
                    label: Text('Kỳ ${periodLabel(month)}'),
                  ),
                ),
                IconButton(
                  onPressed: () => shift(1),
                  tooltip: 'Tháng sau',
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
            if (loading) const LinearProgressIndicator(),
            if (data != null)
              AbsorbPointer(
                absorbing: loading,
                child: RentalPanels(
                  key: ValueKey(
                    '${data.id}-${data.property['role']}-${data.property['permissions']}',
                  ),
                  data: data,
                  open: open,
                  remove: remove,
                  read: readNotice,
                  section: section,
                  onSection: (value) => setState(() => section = value),
                ),
              ),
          ],
        ],
      ),
    );
  }
}
