import 'package:intl/intl.dart';

typedef RentalRow = Map<String, dynamic>;

const rentalRoles = {
  'OWNER': 'Chủ trọ',
  'STAFF': 'Nhân viên',
  'TENANT': 'Người thuê',
};
const rentalPermissions = {
  'rooms': 'Quản lý phòng',
  'contracts': 'Khách thuê và hợp đồng',
  'readings': 'Ghi điện nước',
  'invoices': 'Lập hóa đơn',
  'payments': 'Thu tiền và duyệt giao dịch',
  'notifications': 'Gửi thông báo',
};
const rentalComponents = {
  'RENT': 'Tiền phòng',
  'ELECTRIC': 'Tiền điện',
  'WATER': 'Tiền nước',
  'SERVICE': 'Dịch vụ',
};
const rentalStatuses = {
  'VACANT': 'Trống',
  'OCCUPIED': 'Đang thuê',
  'MAINTENANCE': 'Bảo trì',
  'ACTIVE': 'Đang thuê',
  'UPCOMING': 'Sắp thuê',
  'ENDED': 'Đã kết thúc',
  'OVERDUE': 'Quá hạn',
  'PAID': 'Đã thu đủ',
  'PARTIAL': 'Thu một phần',
  'UNPAID': 'Chưa thu',
  'PENDING': 'Chờ duyệt',
  'APPROVED': 'Đã duyệt',
  'REJECTED': 'Từ chối',
  'RECORDED': 'Đã thu',
};

final _number = NumberFormat.decimalPattern('vi_VN');
String vnd(dynamic value) => '${_number.format(value as num)} ₫';
String periodLabel(String month) =>
    '${month.substring(5, 7)}/${month.substring(0, 4)}';
String localDate(String? value) => value == null
    ? 'Chưa xác định'
    : DateFormat('dd/MM/yyyy').format(DateTime.parse(value));
String isoDate(DateTime date) => DateFormat('yyyy-MM-dd').format(date);

List<RentalRow> rentalRows(dynamic raw) {
  if (raw is! List || raw.any((entry) => entry is! Map)) {
    throw const FormatException('Dữ liệu nhà trọ không hợp lệ.');
  }
  return raw.map((value) => RentalRow.from(value as Map)).toList();
}

List<RentalRow> pendingPayments(RentalRow bill) =>
    rentalRows(bill['payments'])
        .where((p) => p['status'] == 'PENDING')
        .toList();

int meterCost(RentalRow meter, String kind) {
  final end = (meter['${kind}Current'] as num) * 1000;
  final start = (meter['${kind}Previous'] as num) * 1000;
  final usage = BigInt.from(end.round() - start.round());
  final rate = BigInt.from(meter['${kind}Rate'] as int);
  return ((usage * rate + BigInt.from(500)) ~/ BigInt.from(1000)).toInt();
}

class RentalWorkspace {
  RentalWorkspace(RentalRow raw)
    : property = RentalRow.from(raw['property']),
      month = raw['month'],
      today = raw['today'],
      bank = raw['bank'] == null ? null : RentalRow.from(raw['bank']),
      staff = rentalRows(raw['staff']),
      rooms = rentalRows(raw['rooms']),
      tenants = rentalRows(raw['tenants']),
      contracts = rentalRows(raw['contracts']),
      readings = rentalRows(raw['readings']),
      invoices = rentalRows(raw['invoices']),
      notices = rentalRows(raw['notices']);

  final RentalRow property;
  final String month, today;
  final RentalRow? bank;
  final List<RentalRow> staff,
      rooms,
      tenants,
      contracts,
      readings,
      invoices,
      notices;
  String get id => property['id'];
  bool get owner => property['role'] == 'OWNER';
  bool get renter => property['role'] == 'TENANT';
  bool can(String permission) =>
      (property['permissions'] as List).contains(permission);
  bool get canSeeBills => renter || can('invoices') || can('payments');
  List<RentalRow> get inPeriod =>
      invoices.where((i) => i['month'] == month).toList();
  RentalRow? meter(String roomId, {bool previous = false}) => readings
      .where((r) => r['roomId'] == roomId && (r['month'] != month) == previous)
      .firstOrNull;

  List<RentalRow> eligibleContracts({String? roomId}) {
    final ready = readings
        .where((r) => r['month'] == month && r['invoiced'] == false)
        .map((r) => r['roomId'])
        .toSet();
    return contracts
        .where(
          (c) =>
              c['billingRevision'] != null &&
              (roomId == null || roomId == c['roomId']) &&
              ready.contains(c['roomId']) &&
              (c['startDate'] as String).substring(0, 7).compareTo(month) <=
                  0 &&
              (c['endDate'] == null ||
                  (c['endDate'] as String).substring(0, 7).compareTo(month) >=
                      0),
        )
        .toList();
  }

  Map<String, String> get tabs => {
    'overview': 'Tổng quan',
    if (can('rooms') || can('contracts')) 'leases': 'Phòng & khách',
    if (can('readings')) 'meters': 'Điện nước',
    if (canSeeBills) 'billing': 'Thu tiền',
    if (owner) 'settings': 'Quản lý',
  };
}
