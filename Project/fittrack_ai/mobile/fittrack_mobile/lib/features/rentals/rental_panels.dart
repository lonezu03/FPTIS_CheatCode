import 'package:flutter/material.dart';

import 'rental_action.dart';
import 'rental_billing.dart';
import 'rental_data.dart';

class RentalPanels extends StatefulWidget {
  const RentalPanels({
    super.key,
    required this.data,
    required this.open,
    required this.remove,
    required this.read,
    required this.section,
    required this.onSection,
  });
  final RentalWorkspace data;
  final OpenRental open;
  final RemoveRental remove;
  final ValueChanged<String> read, onSection;
  final String section;
  @override
  State<RentalPanels> createState() => _RentalPanelsState();
}

class _RentalPanelsState extends State<RentalPanels> {
  RentalWorkspace get data => widget.data;
  OpenRental get open => widget.open;
  RemoveRental get remove => widget.remove;
  String category = '';
  String search = '';
  @override
  void didUpdateWidget(covariant RentalPanels oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.section != oldWidget.section) search = '';
  }

  bool matches(String text) =>
      text.toLowerCase().contains(search.toLowerCase().trim());
  void chooseCategory(String value) => setState(() {
    category = value;
    search = '';
  });
  void filter(String value) => setState(() => search = value);

  Widget card(List<Widget> children) => Card(
    margin: const EdgeInsets.only(bottom: 12),
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: children
            .map(
              (c) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: c,
              ),
            )
            .toList(),
      ),
    ),
  );
  Widget heading(String title) => Text(
    title,
    style: Theme.of(context).textTheme.titleMedium
        ?.copyWith(fontWeight: FontWeight.w700),
  );
  Widget line(String title, VoidCallback edit, {VoidCallback? delete}) => Row(
    children: [
      Expanded(child: heading(title)),
      IconButton(
        tooltip: 'Sửa $title',
        onPressed: edit,
        icon: const Icon(Icons.edit_outlined),
      ),
      if (delete != null)
        IconButton(
          tooltip: 'Xóa $title',
          onPressed: delete,
          icon: const Icon(Icons.delete_outline),
        ),
    ],
  );
  Widget choices(
    Map<String, String> items,
    String current,
    ValueChanged<String> onChange,
  ) => Wrap(
    spacing: 6,
    runSpacing: 2,
    children: [
      for (final entry in items.entries)
        ChoiceChip(
          label: Text(entry.value),
          selected: current == entry.key,
          showCheckmark: false,
          onSelected: (_) => onChange(entry.key),
        ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final section = widget.section;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        choices(data.tabs, section, widget.onSection),
        const SizedBox(height: 14),
        ...switch (section) {
          'leases' => operations(),
          'meters' => meters(),
          'billing' => [RentalBilling(data: data, open: open, remove: remove)],
          'settings' => settings(),
          _ => overview(),
        },
      ],
    );
  }

  List<Widget> overview() {
    final period = data.inPeriod;
    final total = period.fold<int>(0, (acc, i) => acc + (i['total'] as int));
    final paid = period.fold<int>(0, (acc, i) => acc + (i['paid'] as int));
    final today = DateTime.parse(data.today);
    final due = isoDate(today.add(const Duration(days: 3)));
    final soon = isoDate(today.add(const Duration(days: 30)));
    final tasks = <(int, String, String)>[
      if (data.can('payments') || data.renter)
        (
          data.invoices.expand(pendingPayments).length,
          'yêu cầu thanh toán chờ duyệt',
          'billing',
        ),
      if (data.canSeeBills) ...[
        (
          data.invoices.where((i) => i['status'] == 'OVERDUE').length,
          'hóa đơn quá hạn',
          'billing',
        ),
        (
          data.invoices
              .where(
                (i) =>
                    i['balance'] > 0 &&
                    i['dueDate'] != null &&
                    (i['dueDate'] as String).compareTo(data.today) >= 0 &&
                    (i['dueDate'] as String).compareTo(due) <= 0,
              )
              .length,
          'hóa đơn đến hạn trong 3 ngày',
          'billing',
        ),
        (
          data.invoices
              .where((i) => i['month'] != data.month && i['balance'] > 0)
              .length,
          'hóa đơn còn nợ ở kỳ khác',
          'billing',
        ),
      ],
      if (data.can('readings'))
        (
          data.rooms
              .where(
                (r) =>
                    r['status'] != 'MAINTENANCE' && data.meter(r['id']) == null,
              )
              .length,
          'phòng chưa ghi điện nước',
          'meters',
        ),
      if (data.can('invoices'))
        (
          data.eligibleContracts().map((c) => c['roomId']).toSet().length,
          'phòng có thể lập hóa đơn',
          'billing',
        ),
      if (data.can('contracts'))
        (
          data.contracts
              .where(
                (c) =>
                    c['status'] == 'ACTIVE' &&
                    c['endDate'] != null &&
                    (c['endDate'] as String).compareTo(soon) <= 0,
              )
              .length,
          'hợp đồng sắp hết hạn trong 30 ngày',
          'leases',
        ),
    ];
    return [
      if (data.canSeeBills)
        Card(
          color: const Color(0xff065b48),
          margin: const EdgeInsets.only(bottom: 12),
          child: InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => widget.onSection('billing'),
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: DefaultTextStyle(
                style: const TextStyle(color: Colors.white, fontSize: 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${data.renter ? 'Còn phải trả' : 'Còn phải thu'} · ${periodLabel(data.month)}',
                          ),
                        ),
                        const Icon(
                          Icons.arrow_forward,
                          color: Colors.white,
                          size: 20,
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      vnd(total - paid),
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 26,
                      ),
                    ),
                    const SizedBox(height: 16),
                    LinearProgressIndicator(
                      value: total > 0 ? paid / total : 0,
                      backgroundColor: Colors.white24,
                      color: const Color(0xff93edce),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      spacing: 12,
                      children: [
                        Text(
                          '${data.renter ? 'Đã trả' : 'Đã thu'} ${vnd(paid)}',
                        ),
                        Text('Tổng ${vnd(total)}'),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      if (data.can('rooms') || data.can('contracts'))
        card([
          heading('Phòng hôm nay'),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            children: [
              for (final s in ['OCCUPIED', 'VACANT', 'MAINTENANCE'])
                Text(
                  '${rentalStatuses[s]} · ${data.rooms.where((r) => r['status'] == s).length}',
                ),
            ],
          ),
          if (data.rooms.isEmpty && data.can('rooms'))
            FilledButton.icon(
              onPressed: () => open(RentalTask.room),
              icon: const Icon(Icons.add),
              label: const Text('Thêm phòng'),
            )
          else
            OutlinedButton(
              onPressed: () => widget.onSection('leases'),
              child: const Text('Xem danh sách'),
            ),
        ]),
      if (data.renter) ...[
        RentalBank(bank: data.bank),
        card([
          heading('Hợp đồng của tôi'),
          if (data.contracts.isEmpty) const Text('Chưa có hợp đồng.'),
          for (final c in data.contracts) ...[
            const Divider(),
            Text('Phòng ${c['roomName']} · ${rentalStatuses[c['status']]}'),
            ...contractInfo(c),
          ],
        ]),
      ],
      if (tasks.isNotEmpty)
        card([
          heading('Cần xử lý'),
          if (tasks.every((t) => t.$1 == 0))
            const Text('Không có việc tồn đọng.'),
          for (final task in tasks.where((t) => t.$1 > 0))
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text('${task.$1} ${task.$2}'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => widget.onSection(task.$3),
            ),
        ]),
      card([
        heading('Thông báo'),
        if (data.can('notifications'))
          OutlinedButton.icon(
            onPressed: () => open(RentalTask.notice),
            icon: const Icon(Icons.send_outlined),
            label: const Text('Gửi thông báo'),
          ),
        if (data.notices.isEmpty)
          const Text('Chưa có thông báo trong khu này.'),
        for (final n in data.notices)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(
              n['title'],
              style: TextStyle(
                fontWeight: n['read'] == true
                    ? FontWeight.normal
                    : FontWeight.bold,
              ),
            ),
            subtitle: Text('${n['message']}\n${localDate(n['createdAt'])}'),
            trailing: n['read'] == true
                ? null
                : IconButton(
                    tooltip: 'Đánh dấu đã đọc',
                    onPressed: () => widget.read(n['id']),
                    icon: const Icon(Icons.check),
                  ),
          ),
      ]),
    ];
  }

  List<Widget> contractInfo(RentalRow c) => [
    Text('${localDate(c['startDate'])} – ${localDate(c['endDate'])}'),
    Text('${vnd(c['rent'])}/tháng · Cọc ${vnd(c['deposit'])}'),
    if (c['note'] != null) Text(c['note']),
  ];
}

extension _Operations on _RentalPanelsState {
  List<Widget> operations() {
    final groups = {
      if (data.can('rooms')) 'room': 'Phòng',
      if (data.can('contracts')) ...{
        'tenant': 'Khách thuê',
        'contract': 'Hợp đồng',
      },
    };
    final current = groups.containsKey(category) ? category : groups.keys.first;
    final (task, title) = switch (current) {
      'room' => (RentalTask.room, 'Thêm phòng'),
      'tenant' => (RentalTask.tenant, 'Thêm khách'),
      _ => (RentalTask.contract, 'Lập hợp đồng'),
    };
    final rows = switch (current) {
      'room' => data.rooms.where(
        (r) => matches('${r['name']} ${rentalStatuses[r['status']]}'),
      ),
      'tenant' => data.tenants.where(
        (t) => matches('${t['name']} ${t['phone'] ?? ''}'),
      ),
      _ => data.contracts.where(
        (c) => matches(
          '${c['roomName']} ${c['tenantName']} ${rentalStatuses[c['status']]}',
        ),
      ),
    };
    return [
      choices(groups, current, chooseCategory),
      const SizedBox(height: 10),
      FilledButton.icon(
        onPressed: () => open(task),
        icon: const Icon(Icons.add),
        label: Text(title),
      ),
      const SizedBox(height: 10),
      TextField(
        key: ValueKey(current),
        decoration: const InputDecoration(
          labelText: 'Tìm trong danh sách',
          prefixIcon: Icon(Icons.search),
        ),
        onChanged: filter,
      ),
      const SizedBox(height: 12),
      if (rows.isEmpty)
        Text(
          search.isEmpty
              ? 'Chưa có ${groups[current]!.toLowerCase()}.'
              : 'Không tìm thấy kết quả.',
        ),
      for (final row in rows)
        switch (current) {
          'room' => roomCard(row),
          'tenant' => tenantCard(row),
          _ => contractCard(row),
        },
    ];
  }

  Widget roomCard(RentalRow room) => card([
    line(
      'Phòng ${room['name']}',
      () => open(RentalTask.room, item: room),
      delete: () => remove('/rooms/${room['id']}', 'phòng ${room['name']}'),
    ),
    Text('${vnd(room['rent'])}/tháng · ${rentalStatuses[room['status']]}'),
    if (room['note'] != null) Text(room['note']),
    if (data.can('contracts') && room['status'] != 'MAINTENANCE')
      OutlinedButton(
        onPressed: () => open(RentalTask.contract, roomId: room['id']),
        child: const Text('Lập hợp đồng'),
      ),
  ]);

  Widget tenantCard(RentalRow tenant) => card([
    line(
      tenant['name'],
      () => open(RentalTask.tenant, item: tenant),
      delete: data.owner || tenant['linked'] != true
          ? () => remove('/tenants/${tenant['id']}', 'khách ${tenant['name']}')
          : null,
    ),
    if (tenant['phone'] != null) Text(tenant['phone']),
    if (tenant['note'] != null) Text(tenant['note']),
    Text(tenant['linked'] == true ? 'Đã liên kết AnCai' : 'Chưa liên kết'),
    OutlinedButton(
      onPressed: () => open(RentalTask.contract, tenantId: tenant['id']),
      child: const Text('Lập hợp đồng'),
    ),
  ]);

  Widget contractCard(RentalRow lease) => card([
    line(
      '${lease['roomName']} · ${lease['tenantName']}',
      () => open(RentalTask.contract, item: lease),
      delete: () => remove(
        '/contracts/${lease['id']}',
        'hợp đồng phòng ${lease['roomName']}',
      ),
    ),
    Text(rentalStatuses[lease['status']]!),
    ...contractInfo(lease),
    if (lease['status'] == 'ACTIVE')
      OutlinedButton(
        onPressed: () => open(RentalTask.end, item: lease),
        child: const Text('Trả phòng'),
      ),
  ]);

  List<Widget> meters() {
    final recorded = data.readings
        .where((r) => r['month'] == data.month)
        .length;
    final eligible = data.eligibleContracts().map((c) => c['roomId']).toSet();
    return [
      heading('Đã ghi $recorded/${data.rooms.length} phòng'),
      const SizedBox(height: 12),
      if (data.rooms.isEmpty) const Text('Chưa có phòng để ghi chỉ số.'),
      for (final room in data.rooms)
        meterCard(room, data.meter(room['id']), eligible.contains(room['id'])),
    ];
  }

  Widget meterCard(RentalRow room, RentalRow? meter, bool eligible) {
    final name = 'Phòng ${room['name']}';
    if (meter == null) {
      return card([
        heading(name),
        Text('${rentalStatuses[room['status']]} · Chưa ghi'),
        OutlinedButton(
          onPressed: () => open(RentalTask.reading, roomId: room['id']),
          child: const Text('Ghi chỉ số'),
        ),
      ]);
    }
    return card([
      if (meter['invoiced'] == true) ...[
        heading(name),
        const Text('Đã lập hóa đơn'),
      ] else
        line(
          name,
          () => open(RentalTask.reading, roomId: room['id'], item: meter),
          delete: () => remove(
            '/readings/${meter['id']}',
            'chỉ số phòng ${room['name']}',
          ),
        ),
      Text(
        'Điện ${meter['electricPrevious']} → ${meter['electricCurrent']} kWh · ${vnd(meterCost(meter, 'electric'))}',
      ),
      Text(
        'Nước ${meter['waterPrevious']} → ${meter['waterCurrent']} m³ · ${vnd(meterCost(meter, 'water'))}',
      ),
      if (eligible && data.can('invoices'))
        OutlinedButton(
          onPressed: () => open(RentalTask.invoice, roomId: room['id']),
          child: const Text('Lập hóa đơn'),
        ),
    ]);
  }

  List<Widget> settings() => [
    card([
      line(
        data.property['name'],
        () => open(RentalTask.property, item: data.property),
        delete: () => remove('', 'khu ${data.property['name']}'),
      ),
      Text(data.property['address'] ?? 'Chưa cập nhật địa chỉ'),
    ]),
    RentalBank(
      bank: data.bank,
      onEdit: () => open(RentalTask.bank, item: data.bank),
    ),
    card([
      heading('Nhân viên tại khu này'),
      FilledButton.icon(
        onPressed: () => open(RentalTask.staff),
        icon: const Icon(Icons.add),
        label: const Text('Thêm nhân viên'),
      ),
      if (data.staff.isEmpty)
        const Text(
          'Chưa có nhân viên. Dùng mã AnCai của người nhận để cấp quyền tại khu này.',
        ),
      for (final s in data.staff) ...[
        const Divider(),
        Text(s['name'] ?? s['userId']),
        Text(
          (s['permissions'] as List)
              .map((p) => rentalPermissions[p])
              .join(' · '),
        ),
        Wrap(
          spacing: 6,
          children: [
            OutlinedButton(
              onPressed: () => open(RentalTask.staff, item: s),
              child: const Text('Sửa quyền'),
            ),
            TextButton(
              onPressed: () =>
                  remove('/staff/${s['id']}', s['name'] ?? 'Nhân viên này'),
              child: const Text('Thu hồi'),
            ),
          ],
        ),
      ],
    ]),
  ];
}
