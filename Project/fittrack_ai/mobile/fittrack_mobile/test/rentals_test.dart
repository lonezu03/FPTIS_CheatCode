import 'dart:async';

import 'package:dio/dio.dart';
import 'package:fittrack_mobile/core/network/api_client.dart';
import 'package:fittrack_mobile/features/auth/auth_session.dart';
import 'package:fittrack_mobile/features/rentals/rental_action.dart';
import 'package:fittrack_mobile/features/rentals/rental_data.dart';
import 'package:fittrack_mobile/features/rentals/rentals_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';

class _Api extends ApiClient {
  _Api({this.role = 'OWNER', this.hasProperty = true});
  final String role;
  bool hasProperty;
  final writes = <(String, RentalRow)>[];
  final requests = <String>[];
  Completer<RentalRow>? paused;
  RentalRow get site => {
    'id': 'a',
    'version': 2,
    'name': 'Nhà Mây',
    'role': role,
    'permissions': role == 'OWNER'
        ? rentalPermissions.keys.toList()
        : role == 'STAFF'
        ? ['readings']
        : [],
  };
  RentalRow fixture(String month) {
    final reading = {
      'id': 'm',
      'month': month,
      'roomId': 'r',
      'waterPrevious': 0,
      'waterCurrent': 2,
      'waterRate': 10000,
      'electricPrevious': 0,
      'electricCurrent': 5.125,
      'electricRate': 3500,
      'invoiced': true,
    };
    return {
      'property': site,
      'month': month,
      'today': '2026-12-27',
      'staff': [],
      'bank': null,
      'rooms': role == 'TENANT'
          ? []
          : [
              {
                'id': 'r',
                'name': 'A101',
                'rent': 1000000,
                'status': 'OCCUPIED',
              },
            ],
      'tenants': role == 'OWNER'
          ? [
              {'id': 't', 'name': 'An', 'linked': true, 'version': 4},
            ]
          : [],
      'contracts': role == 'STAFF'
          ? []
          : [
              {
                'id': 'c',
                'billingRevision': 'invoice-v1',
                'roomName': 'A101',
                'roomId': 'r',
                'tenantName': 'An',
                'tenantId': 't',
                'startDate': '2025-01-01',
                'endDate': null,
                'rent': 1000000,
                'deposit': 500000,
                'status': 'ACTIVE',
              },
            ],
      'readings': role == 'TENANT' ? [] : [reading],
      'invoices': role == 'STAFF'
          ? []
          : [
              {
                'id': 'i',
                'canDelete': false,
                'roomId': 'r',
                'roomName': 'A101',
                'month': month,
                'status': 'PARTIAL',
                'tenantName': 'An',
                'total': 1037938,
                'paid': 100000,
                'balance': 937938,
                'rent': 1000000,
                'electricAmount': 17938,
                'waterAmount': 20000,
                'discount': 0,
                'serviceAmount': 0,
                'reading': reading,
                'payments': [
                  {
                    'id': 'p',
                    'paidAt': '2026-12-20',
                    'amount': 500000,
                    'status': 'PENDING',
                    'method': 'BANK_TRANSFER',
                  },
                ],
              },
            ],
      'notices': [],
    };
  }

  @override
  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? queryParameters,
    CancelToken? cancelToken,
  }) async {
    requests.add(path);
    if (path == '/rentals')
      return {
        'userId': 'u',
        'properties': hasProperty ? [site] : [],
      };
    expect(path, '/rentals/a');
    if (paused != null) {
      final wait = paused!;
      paused = null;
      return wait.future;
    }
    return fixture(queryParameters!['month']);
  }

  @override
  Future<dynamic> put(String path, {Object? data}) async {
    writes.add((path, RentalRow.from(data as Map)));
    return {'id': 'a'};
  }

  @override
  Future<dynamic> post(String path, {Object? data}) async {
    writes.add((path, RentalRow.from(data as Map)));
    if (path == '/rentals') hasProperty = true;
    return {'id': 'a'};
  }
}

Future<void> mount(WidgetTester tester, _Api api, {bool enabled = true}) async {
  tester.view.physicalSize = const Size(375, 812);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final session = AuthSession(api)
    ..user = AuthUser.fromJson({
      'userId': 'u',
      'role': 'USER',
      'rentalEnabled': enabled,
    });
  addTearDown(session.dispose);
  addTearDown(api.activity.dispose);
  await tester.pumpWidget(
    MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: api),
        ChangeNotifierProvider<AuthSession>.value(value: session),
      ],
      child: const MaterialApp(home: Scaffold(body: RentalsScreen())),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pumpAndSettle();
  await t.tap(f);
  await t.pumpAndSettle();
}

void main() {
  testWidgets('disabled account does not fetch rental data', (tester) async {
    final api = _Api();
    await mount(tester, api, enabled: false);
    expect(find.textContaining('chưa được cấp quyền'), findsOneWidget);
    expect(api.requests, isEmpty);
  });
  testWidgets('owner creates first property inside the same screen', (
    tester,
  ) async {
    final api = _Api(hasProperty: false);
    await mount(tester, api);
    await tap(tester, find.text('Tạo khu trọ'));
    await tester.enterText(find.byType(TextFormField).first, 'Nhà Mây');
    await tap(tester, find.text('Lưu'));
    expect(api.writes.single.$1, '/rentals');
    expect(api.writes.single.$2['name'], 'Nhà Mây');
    expect(find.text('Phòng & khách'), findsOneWidget);
    expect(find.text('Quản lý nhà trọ'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('tenant reports a transfer without managerial controls', (
    tester,
  ) async {
    final api = _Api(role: 'TENANT');
    await mount(tester, api);
    expect(find.text('Hợp đồng của tôi'), findsOneWidget);
    expect(find.text('Quản lý'), findsNothing);
    expect(find.text('Phòng & khách'), findsNothing);
    await tap(tester, find.text('Thu tiền'));
    expect(find.text('Duyệt'), findsNothing);
    expect(find.text('Lập hóa đơn'), findsNothing);
    await tap(tester, find.text('Báo chuyển khoản'));
    await tester.enterText(find.byType(TextFormField).first, '150000');
    await tap(
      tester,
      find.widgetWithText(FilledButton, 'Báo chuyển khoản').last,
    );
    final (path, body) = api.writes.single;
    expect(path, '/rentals/a/invoices/i/payments');
    expect(body['amount'], 150000);
    expect(body['operationId'], isNotEmpty);
    expect(body['intent'], 'REPORT_TRANSFER');
    expect(body['component'], isNull);
    expect(body['method'], 'BANK_TRANSFER');
    expect(tester.takeException(), isNull);
  });
  testWidgets('owner reviews pending payments on narrow screens', (
    tester,
  ) async {
    final api = _Api();
    await mount(tester, api);
    await tap(tester, find.text('Thu tiền'));
    await tap(tester, find.text('Duyệt'));
    await tap(tester, find.widgetWithText(FilledButton, 'Xác nhận thanh toán'));
    expect(api.writes.single.$1, '/rentals/a/payments/p/review');
    expect(api.writes.single.$2['approve'], isTrue);
    expect(tester.takeException(), isNull);
  });
  testWidgets(
    'staff can only access assigned work and stale month responses are ignored',
    (tester) async {
      final api = _Api(role: 'STAFF');
      await mount(tester, api);
      expect(find.text('Thu tiền'), findsNothing);
      expect(find.text('Phòng & khách'), findsNothing);
      await tap(tester, find.text('Điện nước'));
      expect(find.textContaining('Đã ghi 1/1'), findsOneWidget);
      final slow = Completer<RentalRow>();
      api.paused = slow;
      await tester.tap(find.byTooltip('Tháng trước'));
      await tester.pump();
      await tester.tap(find.byTooltip('Tháng sau'));
      await tester.pumpAndSettle();
      slow.complete(api.fixture('2020-01'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Đã ghi 1/1'), findsOneWidget);
      expect(find.text('Thử lại'), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );
  test('billing candidates exclude issued or out-of-period leases; meter rounding is exact', () {
    final api = _Api();
    final raw = api.fixture('2026-12');
    final reading = raw['readings'][0];
    expect(meterCost(reading, 'electric'), 17938);
    expect(
      meterCost({
        'electricPrevious': 0,
        'electricCurrent': 9007.501,
        'electricRate': 999999999,
      }, 'electric'),
      9007500990992,
    );
    expect(RentalWorkspace(raw).eligibleContracts(), isEmpty);
    reading['invoiced'] = false;
    expect(RentalWorkspace(raw).eligibleContracts().single['id'], 'c');
    raw['contracts'][0]['endDate'] = '2026-11-30';
    expect(RentalWorkspace(raw).eligibleContracts(), isEmpty);
    api.activity.dispose();
  });
  test('invoice submission keeps the reviewed period and version', () async {
    final api = _Api();
    final raw = api.fixture('2026-12');
    raw['readings'][0]['invoiced'] = false;
    final action = RentalAction(RentalTask.invoice, RentalWorkspace(raw));
    await action.save(api, {
      'contractIds': ['c'],
      'serviceAmount': 50000,
    });
    expect(api.writes.single.$1, '/rentals/a/invoices');
    expect(api.writes.single.$2, {
      'month': '2026-12',
      'choices': [
        {'contractId': 'c', 'revision': 'invoice-v1'},
      ],
      'serviceAmount': 50000,
    });
    api.activity.dispose();
  });
  test('retries of a single transaction reuse its operation id', () async {
    final api = _Api();
    final view = RentalWorkspace(api.fixture('2026-12'));
    final action = RentalAction(
      RentalTask.payment,
      view,
      item: view.invoices.first,
    );
    await action.save(api, {'amount': 2000});
    await action.save(api, {'amount': 2000});
    expect(api.writes.first.$2['intent'], 'RECORD_RECEIPT');
    expect(
      api.writes.first.$2['operationId'],
      api.writes.last.$2['operationId'],
    );
    api.activity.dispose();
  });
  test(
    'bank, property and notice edits retain the reviewed versions',
    () async {
      final api = _Api();
      addTearDown(api.activity.dispose);
      final view = RentalWorkspace(api.fixture('2026-12'));
      await RentalAction(
        RentalTask.property,
        view,
        item: view.property,
      ).save(api, {'name': 'Mây'});
      expect(api.writes.last.$2, {'version': 2, 'name': 'Mây'});
      await RentalAction(
        RentalTask.bank,
        view,
      ).save(api, {'accountNumber': '00123'});
      expect(api.writes.last.$2, {'version': 2, 'accountNumber': '00123'});
      final notify = RentalAction(RentalTask.notice, view);
      await notify.save(api, {
        'title': 'Lịch mới',
        'tenantIds': ['t'],
      });
      expect(api.writes.last.$2, {
        'title': 'Lịch mới',
        'tenantVersions': {'t': 4},
      });
      await expectLater(
        notify.save(api, {
          'tenantIds': ['t', 'missing'],
        }),
        throwsFormatException,
      );
      expect(api.writes.length, 3);
    },
  );
}
