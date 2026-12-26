import 'package:fittrack_mobile/features/fitness/training_data.dart';
import 'package:fittrack_mobile/features/fitness/workout_plans_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
    'preview and edit a personal copy without changing the template',
    (tester) async {
      final template = <String, dynamic>{
        'id': 'not-a-personal-plan',
        'version': 4,
        'name': 'Tập tại nhà',
        'description': 'Dùng thảm',
        'days': [
          {
            'name': 'Buổi A',
            'exercises': [
              {
                'exerciseName': 'Bird Dog',
                'exerciseId': 'e1',
                'targetSets': 2,
                'targetReps': 6,
                'restSeconds': 45,
                'coachingNote': 'Mỗi bên',
              },
            ],
          },
        ],
      };
      Map<String, dynamic>? selection;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () async {
                  selection = await showModalBottomSheet<Map<String, dynamic>>(
                    context: context,
                    isScrollControlled: true,
                    builder: (_) => PlanTemplatePicker(templates: [template]),
                  );
                },
                child: const Text('Mở'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Mở'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Xem 1 buổi tập'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Bird Dog'), findsOneWidget);
      expect(selection, isNull);
      await tester.tap(find.text('Dùng mẫu này'));
      await tester.pumpAndSettle();
      final draft = trainingPlanDraft(selection!);
      expect(draft['id'], isNull);
      expect(draft['version'], isNull);
      draft['days'][0]['name'] = 'Cá nhân';
      expect(template['days'][0]['name'], 'Buổi A');
      final payload = trainingPlanPayload(draft);
      expect(payload.containsKey('version'), isFalse);
      final item = payload['days'][0]['exercises'][0];
      expect(item['exerciseId'], 'e1');
      expect(item['restSeconds'], 45);
      expect(item['coachingNote'], 'Mỗi bên');
    },
  );
}
