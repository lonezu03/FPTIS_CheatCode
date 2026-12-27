import 'dart:math';

import '../../core/network/api_client.dart';
import 'rental_data.dart';

enum RentalTask {
  property('Khu trọ', ''),
  room('Phòng trọ', 'rooms'),
  tenant('Khách thuê', 'tenants'),
  contract('Hợp đồng', 'contracts'),
  end('Trả phòng', 'contracts'),
  reading('Ghi chỉ số điện nước', 'readings'),
  invoice('Lập hóa đơn', 'invoices'),
  payment('Ghi nhận thu', 'payments'),
  approve('Xác nhận thanh toán', 'payments'),
  reject('Từ chối yêu cầu', 'payments'),
  bank('Thông tin nhận tiền', 'bank'),
  staff('Quyền nhân viên', 'staff'),
  notice('Gửi thông báo', 'notices');

  const RentalTask(this.title, this.path);
  final String title, path;
}

typedef OpenRental = void Function(
  RentalTask task, {
  RentalRow? item,
  String? roomId,
  String? tenantId,
});
typedef RemoveRental = void Function(String path, String label);

class RentalAction {
  RentalAction(
    this.task,
    this.workspace, {
    this.item,
    this.roomId,
    this.tenantId,
  });
  final RentalTask task;
  final RentalWorkspace? workspace;
  final RentalRow? item;
  final String? roomId, tenantId;
  late final String operationId = List.generate(
    4,
    (_) => Random.secure().nextInt(1 << 31),
  ).join('-');

  String get label => task == RentalTask.payment && workspace!.renter
      ? 'Báo chuyển khoản'
      : task.title;
  String get submitText => switch (task) {
    RentalTask.invoice ||
    RentalTask.payment ||
    RentalTask.approve ||
    RentalTask.reject ||
    RentalTask.end ||
    RentalTask.notice => label,
    _ => 'Lưu',
  };

  Future<dynamic> save(ApiClient api, RentalRow values) async {
    const root = '/rentals';
    final id = item?['id'];
    if (task == RentalTask.property) {
      return id == null
          ? api.post(root, data: values)
          : api.put(
              '$root/$id',
              data: {...values, 'version': item!['version']},
            );
    }
    final data = workspace!;
    final base = '$root/${data.id}';
    final path = '$base/${task.path}';
    switch (task) {
      case RentalTask.end:
        return api.post(
          '$path/$id/end?date=${values['date']}&version=${item!['version']}',
        );
      case RentalTask.bank:
        return api.put(
          path,
          data: {...values, 'version': data.property['version']},
        );
      case RentalTask.staff:
        return api.put(
          path,
          data: {
            ...values,
            if (id != null) ...{'id': id, 'version': item!['version']},
          },
        );
      case RentalTask.notice:
        final message = {...values};
        final recipients = (message.remove('tenantIds') as List)
            .cast<String>()
            .toSet();
        final versions = {
          for (final tenant in data.tenants)
            if (tenant['linked'] == true && recipients.contains(tenant['id']))
              tenant['id'] as String: tenant['version'],
        };
        if (versions.length != recipients.length) {
          throw const FormatException('Hãy tải lại danh sách khách thuê.');
        }
        return api.post(path, data: {...message, 'tenantVersions': versions});
      case RentalTask.invoice:
        final draft = {...values};
        final ids = (draft.remove('contractIds') as List).cast<String>();
        final choices = ids.map((id) {
          final lease = data.contracts.firstWhere((c) => c['id'] == id);
          final revision = lease['billingRevision'];
          if (revision == null) {
            throw const FormatException(
              'Hãy tải lại dữ liệu và xem lại hóa đơn.',
            );
          }
          return {'contractId': id, 'revision': revision};
        }).toList();
        return api.post(
          path,
          data: {...draft, 'choices': choices, 'month': data.month},
        );
      case RentalTask.payment:
        return api.post(
          '$base/invoices/$id/payments',
          data: {
            ...values,
            'operationId': operationId,
            'intent': data.renter ? 'REPORT_TRANSFER' : 'RECORD_RECEIPT',
            if (data.renter) 'method': 'BANK_TRANSFER',
            if (values['component'] == '') 'component': null,
          },
        );
      case RentalTask.approve:
      case RentalTask.reject:
        return api.post(
          '$path/$id/review',
          data: {...values, 'approve': task == RentalTask.approve},
        );
      case RentalTask.reading:
      case RentalTask.room:
      case RentalTask.contract:
      case RentalTask.tenant:
        final payload = {
          ...values,
          if (id != null) 'version': item!['version'],
          if (task == RentalTask.reading) ...{
            'roomId': roomId,
            'month': data.month,
          },
        };
        return id == null
            ? api.post(path, data: payload)
            : api.put('$path/$id', data: payload);
      case RentalTask.property:
        throw StateError('Thiếu khu trọ');
    }
  }
}
