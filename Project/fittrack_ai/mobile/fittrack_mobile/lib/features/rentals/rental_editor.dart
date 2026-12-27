import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/network/api_client.dart';
import '../../core/widgets/common_widgets.dart';
import '../auth/auth_session.dart';
import 'rental_action.dart';
import 'rental_data.dart';

class RentalEditor extends StatefulWidget {
  const RentalEditor({super.key, required this.action, required this.userId});
  final RentalAction action;
  final String userId;

  @override
  State<RentalEditor> createState() => _RentalEditorState();
}

class _RentalEditorState extends State<RentalEditor> {
  final form = GlobalKey<FormState>();
  final fields = <String, TextEditingController>{};
  final dates = <String, String?>{};
  final selected = <String>{};
  final values = <String, dynamic>{};
  bool busy = false;
  bool maintenance = false;
  String? selectedRoom;
  String? error;
  RentalAction get action => widget.action;
  RentalRow? get item => action.item;
  RentalWorkspace get data => action.workspace!;
  List<RentalRow> get choices => data.eligibleContracts(roomId: action.roomId);
  List<RentalRow> get rooms => data.rooms
      .where((r) => r['status'] != 'MAINTENANCE' || r['id'] == item?['roomId'])
      .toList();

  @override
  void initState() {
    super.initState();
    maintenance = item?['status'] == 'MAINTENANCE';
    if (action.task == RentalTask.contract) {
      selectedRoom =
          item?['roomId'] ?? action.roomId ?? rooms.firstOrNull?['id'];
    }
    if (action.task == RentalTask.staff && item != null) {
      selected.addAll((item!['permissions'] as List).cast<String>());
    }
    if (action.task == RentalTask.invoice && choices.length == 1) {
      selected.add(choices.single['id']);
    }
  }

  @override
  void dispose() {
    for (final c in fields.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController controller(String name, Object? value) =>
      fields.putIfAbsent(
        name,
        () => TextEditingController(text: value?.toString() ?? ''),
      );

  Widget text(
    String name,
    String label, {
    Object? initial,
    bool required = false,
    bool readOnly = false,
    int max = 500,
    int lines = 1,
    TextInputType? keyboard,
  }) {
    return TextFormField(
      controller: controller(name, initial ?? item?[name]),
      decoration: InputDecoration(labelText: label, counterText: ''),
      keyboardType: keyboard,
      maxLines: lines,
      maxLength: max,
      readOnly: readOnly,
      validator: (raw) => required && (raw == null || raw.trim().isEmpty)
          ? 'Vui lòng nhập thông tin'
          : null,
      onSaved: (raw) =>
          values[name] = (raw?.trim() ?? '').isEmpty ? null : raw!.trim(),
    );
  }

  Widget number(
    String name,
    String label, {
    num? initial,
    bool meter = false,
    int min = 0,
    num max = 999999999999,
    bool preview = false,
  }) {
    num? parse(String? raw) {
      final value = raw?.trim().replaceAll(',', '.') ?? '';
      if (meter && RegExp(r'^\d+(\.\d{1,3})?$').hasMatch(value)) {
        return num.tryParse(value);
      }
      return RegExp(r'^\d+$').hasMatch(value) ? int.tryParse(value) : null;
    }

    return TextFormField(
      controller: controller(name, initial ?? item?[name]),
      decoration: InputDecoration(labelText: label),
      keyboardType: TextInputType.numberWithOptions(decimal: meter),
      validator: (raw) {
        final n = parse(raw);
        if (n == null || n < min || n > max) {
          return meter
              ? 'Chỉ số không âm, tối đa 3 số lẻ'
              : 'Nhập số tiền hợp lệ';
        }
        return null;
      },
      onChanged: preview ? (_) => setState(() {}) : null,
      onSaved: (raw) => values[name] = parse(raw),
    );
  }

  Widget date(
    String name,
    String label, {
    String? initial,
    bool optional = false,
  }) {
    final iso = dates.putIfAbsent(name, () => initial ?? item?[name]);
    final input = controller(name, iso == null ? '' : localDate(iso));
    return TextFormField(
      readOnly: true,
      controller: input,
      decoration: InputDecoration(
        labelText: label,
        suffixIcon: optional && iso != null
            ? IconButton(
                icon: const Icon(Icons.clear),
                tooltip: 'Xóa ngày',
                onPressed: () => setState(() {
                  dates[name] = null;
                  input.clear();
                }),
              )
            : const Icon(Icons.calendar_today_outlined),
      ),
      onTap: () async {
        final chosen = await showDatePicker(
          context: context,
          initialDate: DateTime.parse(iso ?? data.today),
          firstDate: DateTime(1),
          lastDate: DateTime(9999, 12, 31),
          helpText: label,
          cancelText: 'Hủy',
          confirmText: 'Chọn',
        );
        if (chosen != null && mounted) {
          setState(() {
            dates[name] = isoDate(chosen);
            input.text = localDate(dates[name]);
          });
        }
      },
      validator: (_) =>
          !optional && dates[name] == null ? 'Vui lòng chọn ngày' : null,
      onSaved: (_) => values[name] = dates[name],
    );
  }

  Widget select(
    String name,
    String label,
    Map<String, String> options, {
    String? initial,
    ValueChanged<String>? changed,
  }) {
    return DropdownButtonFormField<String>(
      isExpanded: true,
      initialValue: initial,
      decoration: InputDecoration(labelText: label),
      items: [
        for (final entry in options.entries)
          DropdownMenuItem(
            value: entry.key,
            child: Text(entry.value, overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: (key) {
        if (key != null) changed?.call(key);
      },
      validator: (value) => value == null ? 'Vui lòng chọn' : null,
      onSaved: (value) => values[name] = value,
    );
  }

  Widget multi(
    String key,
    String title, {
    String? subtitle,
    bool locked = false,
  }) => CheckboxListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(title),
    subtitle: subtitle == null ? null : Text(subtitle),
    value: selected.contains(key),
    onChanged: locked
        ? null
        : (value) => setState(() {
            if (value == true) {
              selected.add(key);
            } else {
              selected.remove(key);
            }
          }),
  );

  void toggleMaintenance(bool value) => setState(() => maintenance = value);

  void changeRoom(String id) => setState(() {
    selectedRoom = id;
    final rent = item?['roomId'] == id
        ? item!['rent']
        : rooms.firstWhere((r) => r['id'] == id)['rent'];
    fields['rent']?.text = rent.toString();
  });

  void toggleAll(Iterable<RentalRow> eligible) => setState(() {
    if (selected.isNotEmpty) {
      selected.clear();
    } else {
      selected.addAll(eligible.take(200).map((c) => c['id'] as String));
    }
  });

  bool get unavailable => switch (action.task) {
    RentalTask.contract => rooms.isEmpty || data.tenants.isEmpty,
    RentalTask.notice => !data.tenants.any((t) => t['linked'] == true),
    RentalTask.invoice => choices.isEmpty,
    _ => false,
  };

  Future<void> save() async {
    if (busy || !form.currentState!.validate()) return;
    values.clear();
    form.currentState!.save();
    final group = switch (action.task) {
      RentalTask.staff => 'permissions',
      RentalTask.invoice => 'contractIds',
      RentalTask.notice => 'tenantIds',
      _ => null,
    };
    if (group != null) {
      if (selected.isEmpty || selected.length > 200) {
        setState(() => error = 'Chọn ít nhất một mục và tối đa 200 mục.');
        return;
      }
      values[group] = selected.toList();
    }
    if (action.task == RentalTask.room) values['maintenance'] = maintenance;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final result = await action.save(context.read<ApiClient>(), values);
      if (mounted) {
        Navigator.pop(
          context,
          result is Map ? result['id']?.toString() ?? '' : '',
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          busy = false;
          error = displayError(e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthSession>().user;
    final enabled =
        user != null &&
        user.id == widget.userId &&
        (user.isAdmin || user.rentalEnabled);
    return PopScope(
      canPop: !busy,
      child: SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            20,
            12,
            20,
            20 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: Form(
            key: form,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  action.label,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                if (enabled &&
                    action.workspace != null &&
                    action.task != RentalTask.property)
                  Text(
                    '${data.property['name']} · ${periodLabel(item?['month'] ?? data.month)}',
                  ),
                if (enabled)
                  ...formFields().map(
                    (w) => Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: w,
                    ),
                  )
                else
                  const Text('Bạn không còn quyền truy cập.'),
                if (error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text(
                      error!,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                  ),
                const SizedBox(height: 18),
                if (enabled && !unavailable)
                  FilledButton(
                    onPressed: busy ? null : save,
                    child: Text(busy ? 'Đang lưu…' : action.submitText),
                  ),
                TextButton(
                  onPressed: busy ? null : () => Navigator.pop(context),
                  child: const Text('Đóng'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

extension _FormFields on _RentalEditorState {
  List<Widget> formFields() {
    switch (action.task) {
      case RentalTask.property:
        return [
          text('name', 'Tên khu trọ', required: true, max: 120),
          text('address', 'Địa chỉ', max: 300),
        ];
      case RentalTask.room:
        return [
          text('name', 'Tên phòng', required: true, max: 80),
          number('rent', 'Giá thuê mỗi tháng (đ)'),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Đang bảo trì'),
            value: maintenance,
            onChanged: toggleMaintenance,
          ),
          text('note', 'Ghi chú'),
        ];
      case RentalTask.tenant:
        return [
          text('name', 'Họ và tên', required: true, max: 120),
          text(
            'phone',
            'Số điện thoại',
            keyboard: TextInputType.phone,
            max: 32,
          ),
          text('note', 'Ghi chú'),
          if (data.owner) ...[
            text('userId', 'Mã tài khoản AnCai (tùy chọn)', max: 255),
            const Text(
              'Người thuê lấy mã ở Mã của tôi. Tài khoản được liên kết sẽ xem được các hợp đồng và hóa đơn của khách tại khu này. Xóa mã để ngừng liên kết.',
            ),
          ],
        ];
      case RentalTask.contract:
        if (unavailable) {
          return [
            const Text(
              'Cần có phòng không bảo trì và khách thuê trước khi lập hợp đồng.',
            ),
          ];
        }
        final room = rooms.firstWhere((r) => r['id'] == selectedRoom);
        return [
          select(
            'roomId',
            'Phòng',
            {for (final r in rooms) r['id']: r['name']},
            initial: selectedRoom,
            changed: changeRoom,
          ),
          select('tenantId', 'Khách thuê', {
            for (final t in data.tenants)
              t['id']: '${t['name']} ${t['phone'] ?? ''}',
          }, initial: item?['tenantId'] ?? action.tenantId),
          date(
            'startDate',
            'Ngày bắt đầu',
            initial: item?['startDate'] ?? data.today,
          ),
          date('endDate', 'Ngày kết thúc', optional: true),
          number(
            'rent',
            'Giá thuê mỗi tháng (đ)',
            initial: item?['rent'] ?? room['rent'],
          ),
          number('deposit', 'Tiền cọc (đ)', initial: item?['deposit'] ?? 0),
          text('note', 'Ghi chú người thuê có thể xem'),
        ];
      case RentalTask.end:
        return [
          Text('Phòng ${item!['roomName']} · ${item!['tenantName']}'),
          date('date', 'Ngày thuê cuối cùng', initial: data.today),
          const Text('Phòng trống từ ngày tiếp theo nếu chưa có hợp đồng mới.'),
        ];
      case RentalTask.reading:
        final prev = data.meter(action.roomId!, previous: true);
        return [
          Text(
            'Phòng ${data.rooms.firstWhere((r) => r['id'] == action.roomId)['name']}',
          ),
          if (prev != null && item == null)
            const Text(
              'Đã điền chỉ số đầu kỳ và đơn giá theo tháng trước. Hãy kiểm tra trước khi lưu.',
            ),
          for (final entry in {
            'electric': 'Điện (kWh)',
            'water': 'Nước (m³)',
          }.entries) ...[
            Text(
              entry.value,
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
            number(
              '${entry.key}Previous',
              'Đầu kỳ',
              meter: true,
              max: 9999999999.999,
              initial:
                  item?['${entry.key}Previous'] ??
                  prev?['${entry.key}Current'] ??
                  0,
            ),
            number(
              '${entry.key}Current',
              'Cuối kỳ',
              meter: true,
              max: 9999999999.999,
            ),
            number(
              '${entry.key}Rate',
              'Đơn giá (đ)',
              max: 999999999,
              initial: item?['${entry.key}Rate'] ?? prev?['${entry.key}Rate'],
            ),
          ],
          const Text(
            'Nếu không thu tiền điện hoặc nước, nhập 0 cho đơn giá tương ứng.',
          ),
        ];
      case RentalTask.invoice:
        return invoiceFields();
      case RentalTask.payment:
        final bill = item!;
        return [
          Text(
            'Phòng ${bill['roomName']} · Kỳ ${periodLabel(bill['month'])} · Còn ${vnd(bill['balance'])}',
          ),
          if (pendingPayments(bill).isNotEmpty)
            const Text(
              'Hóa đơn đã có khoản chờ duyệt. Hãy kiểm tra để tránh ghi trùng.',
            ),
          number(
            'amount',
            'Số tiền (đ)',
            initial: bill['balance'],
            min: 1,
            max: bill['balance'],
          ),
          date('paidAt', 'Ngày thanh toán', initial: data.today),
          if (!data.renter)
            select('method', 'Hình thức', {
              'CASH': 'Tiền mặt',
              'BANK_TRANSFER': 'Chuyển khoản',
            }, initial: 'CASH'),
          if (bill['discount'] == 0)
            select('component', 'Khoản thanh toán', {
              '': 'Thanh toán chung',
              ...rentalComponents,
            }, initial: '')
          else
            const Text('Hóa đơn có giảm trừ chỉ hỗ trợ thanh toán chung.'),
          text('note', 'Ghi chú', initial: ''),
          if (data.renter)
            const Text(
              'Chỉ báo khi bạn đã chuyển tiền. Công nợ giảm sau khi giao dịch được duyệt.',
            ),
        ];
      case RentalTask.approve:
      case RentalTask.reject:
        return [
          Text('${vnd(item!['amount'])} · ${localDate(item!['paidAt'])}'),
          Text(
            'Phòng ${item!['roomName']} · ${item!['tenantName']} · Kỳ ${periodLabel(item!['month'])}',
          ),
          if (item!['note'] != null) Text(item!['note']),
          if (action.task == RentalTask.reject)
            text('reason', 'Lý do từ chối', required: true)
          else
            const Text(
              'Xác nhận đã nhận tiền để ghi nhận khoản thu trên hóa đơn.',
            ),
        ];
      case RentalTask.bank:
        return [
          text('bankName', 'Ngân hàng', max: 120),
          text('accountNumber', 'Số tài khoản', max: 60),
          text('accountName', 'Chủ tài khoản', max: 120),
          text(
            'qrUrl',
            'Đường dẫn ảnh QR (HTTPS)',
            keyboard: TextInputType.url,
          ),
        ];
      case RentalTask.staff:
        return [
          text(
            'userId',
            'Mã tài khoản AnCai',
            required: true,
            readOnly: item != null,
            max: 255,
          ),
          const Text(
            'Nhân viên lấy mã ở Mã của tôi. Chọn nhiệm vụ được phép thực hiện tại khu này.',
          ),
          for (final entry in rentalPermissions.entries)
            multi(entry.key, entry.value),
        ];
      case RentalTask.notice:
        if (unavailable) {
          return [const Text('Chưa có khách thuê liên kết tài khoản.')];
        }
        return [
          text('title', 'Tiêu đề', required: true, max: 160),
          text('message', 'Nội dung', lines: 3, max: 1000, required: true),
          const Text('Người nhận trong khu'),
          for (final t in data.tenants.where((t) => t['linked'] == true))
            multi(t['id'], t['name']),
        ];
    }
  }

  List<Widget> invoiceFields() {
    final available = choices;
    final occupied = available
        .where((c) => selected.contains(c['id']))
        .map((c) => c['roomId'])
        .toSet();
    final unambiguous = available.where(
      (c) =>
          available.where((other) => other['roomId'] == c['roomId']).length ==
          1,
    );
    final fees = int.tryParse(fields['serviceAmount']?.text ?? '') ?? 0;
    final discount = int.tryParse(fields['discount']?.text ?? '') ?? 0;
    final widgets = <Widget>[
      Text(
        'Đã chọn ${selected.length} phòng. Mỗi phòng chỉ chọn một hợp đồng.',
      ),
      if (unambiguous.length > 1)
        TextButton(
          onPressed: () => toggleAll(unambiguous),
          child: Text(
            selected.isEmpty ? 'Chọn các phòng chỉ có một hợp đồng' : 'Bỏ chọn',
          ),
        ),
    ];
    for (final c in available) {
      final meter = data.meter(c['roomId'])!;
      final electric = meterCost(meter, 'electric'),
          water = meterCost(meter, 'water');
      widgets.add(
        multi(
          c['id'],
          '${c['roomName']} · ${c['tenantName']} · ${vnd(c['rent'] + electric + water + fees - discount)}',
          subtitle:
              '${localDate(c['startDate'])} – ${localDate(c['endDate'])}\nPhòng ${vnd(c['rent'])} · Điện ${vnd(electric)} · Nước ${vnd(water)}',
          locked:
              !selected.contains(c['id']) &&
              (occupied.contains(c['roomId']) || selected.length >= 200),
        ),
      );
    }
    return [
      ...widgets,
      const Text('Các khoản dưới đây áp dụng cho từng hóa đơn.'),
      number('serviceAmount', 'Dịch vụ (đ)', initial: 0, preview: true),
      number('discount', 'Giảm trừ (đ)', initial: 0, preview: true),
      date('dueDate', 'Hạn thanh toán', optional: true),
      text('note', 'Ghi chú'),
    ];
  }
}
