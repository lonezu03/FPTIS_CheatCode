import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'rental_action.dart';
import 'rental_data.dart';

class RentalBank extends StatelessWidget {
  const RentalBank({super.key, required this.bank, this.onEdit});
  final RentalRow? bank;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final qr = Uri.tryParse(bank?['qrUrl'] ?? '');
    final account = bank?['accountNumber'];
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Thông tin nhận tiền',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 6),
            if (const [
              'bankName',
              'accountName',
              'accountNumber',
              'qrUrl',
            ].every((key) => (bank?[key] ?? '') == ''))
              const Text('Chưa có thông tin nhận tiền.'),
            if (bank?['bankName'] != null) Text(bank!['bankName']),
            if (account != null)
              Row(
                children: [
                  Expanded(child: SelectableText(account)),
                  IconButton(
                    tooltip: 'Sao chép số tài khoản',
                    onPressed: () =>
                        Clipboard.setData(ClipboardData(text: account)),
                    icon: const Icon(Icons.copy_outlined),
                  ),
                ],
              ),
            if (bank?['accountName'] != null) Text(bank!['accountName']),
            if (qr != null &&
                qr.scheme == 'https' &&
                qr.host.isNotEmpty &&
                qr.userInfo.isEmpty)
              OutlinedButton.icon(
                icon: const Icon(Icons.qr_code),
                label: const Text('Xem mã QR'),
                onPressed: () => showDialog<void>(
                  context: context,
                  builder: (c) => AlertDialog(
                    title: const Text('Mã QR nhận tiền'),
                    content: Image.network(
                      qr.toString(),
                      fit: BoxFit.contain,
                      width: 260,
                      height: 260,
                      errorBuilder: (_, _, _) => const Text(
                        'Không tải được ảnh QR. Hãy kiểm tra thông tin với chủ trọ.',
                      ),
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(c),
                        child: const Text('Đóng'),
                      ),
                    ],
                  ),
                ),
              ),
            if (onEdit != null)
              OutlinedButton(onPressed: onEdit, child: const Text('Cập nhật')),
          ],
        ),
      ),
    );
  }
}

class RentalBilling extends StatefulWidget {
  const RentalBilling({
    super.key,
    required this.data,
    required this.open,
    required this.remove,
  });
  final RentalWorkspace data;
  final OpenRental open;
  final RemoveRental remove;
  @override
  State<RentalBilling> createState() => _RentalBillingState();
}

class _RentalBillingState extends State<RentalBilling> {
  RentalWorkspace get data => widget.data;
  String filter = 'all', search = '';

  @override
  Widget build(BuildContext context) {
    final filtered = data.invoices.where((i) {
      if (!'${i['roomName']} ${i['tenantName']}'.toLowerCase().contains(
        search.trim().toLowerCase(),
      )) {
        return false;
      }
      return switch (filter) {
        'pending' => pendingPayments(i).isNotEmpty,
        'paid' => i['status'] == 'PAID',
        'open' => i['balance'] > 0,
        _ => true,
      };
    });
    final ready = data.eligibleContracts().isNotEmpty;
    final filters = {
      'all': 'Tất cả',
      'open': 'Còn nợ',
      if (data.renter || data.can('payments')) 'pending': 'Chờ duyệt',
      'paid': 'Đã thu đủ',
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Hóa đơn · ${periodLabel(data.month)}',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const Text('Bao gồm các kỳ khác còn nợ hoặc chờ duyệt.'),
        const SizedBox(height: 10),
        if (data.renter) RentalBank(bank: data.bank),
        if (data.can('invoices')) ...[
          FilledButton.icon(
            onPressed: ready ? () => widget.open(RentalTask.invoice) : null,
            icon: const Icon(Icons.add),
            label: const Text('Lập hóa đơn'),
          ),
          if (!ready)
            const Text(
              'Cần hợp đồng trong kỳ, chỉ số điện nước và phòng chưa lập hóa đơn.',
            ),
          const SizedBox(height: 10),
        ],
        TextField(
          decoration: const InputDecoration(
            labelText: 'Tìm theo phòng hoặc khách',
            prefixIcon: Icon(Icons.search),
          ),
          onChanged: (value) => setState(() => search = value),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 6,
          children: [
            for (final f in filters.entries)
              ChoiceChip(
                selected: filter == f.key,
                label: Text(f.value),
                showCheckmark: false,
                onSelected: (_) => setState(() => filter = f.key),
              ),
          ],
        ),
        const SizedBox(height: 10),
        if (filtered.isEmpty) const Text('Không có hóa đơn phù hợp.'),
        for (final bill in filtered) invoice(bill),
      ],
    );
  }

  Widget invoice(RentalRow bill) {
    final m = bill['reading'];
    final history = rentalRows(bill['payments']);
    final pending = history.where((p) => p['status'] == 'PENDING');
    final charges = {
      'Tiền phòng': bill['rent'],
      'Điện ${m['electricPrevious']} → ${m['electricCurrent']} kWh · ${vnd(m['electricRate'])}/kWh':
          bill['electricAmount'],
      'Nước ${m['waterPrevious']} → ${m['waterCurrent']} m³ · ${vnd(m['waterRate'])}/m³':
          bill['waterAmount'],
      'Dịch vụ': bill['serviceAmount'],
      'Giảm trừ': -bill['discount'],
      'Tổng cộng': bill['total'],
      (data.renter ? 'Đã trả' : 'Đã thu'): bill['paid'],
    };
    return Card(
      key: ValueKey(bill['id']),
      margin: const EdgeInsets.only(bottom: 14),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Phòng ${bill['roomName']} · ${bill['tenantName']}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Text(
              'Kỳ ${periodLabel(bill['month'])} · ${rentalStatuses[bill['status']]}',
            ),
            if (bill['dueDate'] != null)
              Text('Hạn ${localDate(bill['dueDate'])}'),
            const SizedBox(height: 8),
            Text(
              'Còn lại ${vnd(bill['balance'])}',
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
            ),
            if (bill['balance'] > 0 && (data.renter || data.can('payments')))
              FilledButton(
                onPressed: () => widget.open(RentalTask.payment, item: bill),
                child: Text(data.renter ? 'Báo chuyển khoản' : 'Ghi nhận thu'),
              ),
            for (final p in pending) transaction(p, bill),
            ExpansionTile(
              title: const Text('Chi tiết và giao dịch'),
              tilePadding: EdgeInsets.zero,
              expandedCrossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final charge in charges.entries)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      spacing: 12,
                      children: [
                        Text(charge.key),
                        Text(
                          vnd(charge.value),
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                if (bill['note'] != null) Text(bill['note']),
                for (final p in history.where((p) => p['status'] != 'PENDING'))
                  transaction(p, bill),
                if (data.can('invoices') && bill['canDelete'] == true)
                  TextButton.icon(
                    onPressed: () => widget.remove(
                      '/invoices/${bill['id']}',
                      'hóa đơn phòng ${bill['roomName']} kỳ ${periodLabel(bill['month'])}',
                    ),
                    icon: const Icon(Icons.delete_outline),
                    label: const Text('Xóa hóa đơn'),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget transaction(RentalRow p, RentalRow bill) {
    final review = {
      ...p,
      'roomName': bill['roomName'],
      'tenantName': bill['tenantName'],
      'month': bill['month'],
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Divider(),
        Text(
          '${rentalStatuses[p['status']]} · ${vnd(p['amount'])}',
          style: const TextStyle(fontWeight: FontWeight.bold),
        ),
        Text(
          '${localDate(p['paidAt'])} · ${p['method'] == 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'} · ${rentalComponents[p['component']] ?? 'Thanh toán chung'}',
        ),
        if (p['note'] != null) Text(p['note']),
        if (p['reason'] != null) Text('Lý do từ chối · ${p['reason']}'),
        if (p['status'] == 'PENDING' && data.can('payments'))
          Wrap(
            spacing: 8,
            children: [
              FilledButton(
                onPressed: () => widget.open(RentalTask.approve, item: review),
                child: const Text('Duyệt'),
              ),
              OutlinedButton(
                onPressed: () => widget.open(RentalTask.reject, item: review),
                child: const Text('Từ chối'),
              ),
            ],
          ),
      ],
    );
  }
}
