import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:vivaha/app.dart';
import 'package:vivaha/data/customs_data.dart';
import 'package:vivaha/screens/custom_detail_screen.dart';
import 'package:vivaha/screens/quiz_screen.dart';
import 'package:vivaha/services/app_state.dart';
import 'package:vivaha/services/progress_store.dart';

void main() {
  Future<AppState> buildState() async {
    final AppState state = AppState(
      store: InMemoryProgressStore(),
      clock: () => DateTime(2026, 6, 1, 12),
    );
    await state.load();
    return state;
  }

  testWidgets('starts on the Learn tab with the custom of the day', (WidgetTester tester) async {
    final AppState state = await buildState();
    await tester.pumpWidget(VivahaApp(state: state));
    await tester.pumpAndSettle();

    expect(find.text('Vivaha'), findsOneWidget);
    expect(find.text('Your learning journey'), findsOneWidget);
    expect(find.text('Custom of the day'), findsOneWidget);
    expect(find.text('Continue learning'), findsOneWidget);
  });

  testWidgets('Explore search opens a custom and saves bookmark and learned state', (WidgetTester tester) async {
    final AppState state = await buildState();
    await tester.pumpWidget(VivahaApp(state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Explore'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'Saptapadi');
    await tester.pumpAndSettle();

    expect(find.text('Saptapadi (Seven Steps)'), findsOneWidget);
    await tester.tap(find.text('Saptapadi (Seven Steps)'));
    await tester.pumpAndSettle();

    expect(find.byType(CustomDetailScreen), findsOneWidget);
    expect(find.text('What it means'), findsOneWidget);

    await tester.tap(
      find.descendant(
        of: find.byType(CustomDetailScreen),
        matching: find.byTooltip('Bookmark'),
      ),
    );
    await tester.pumpAndSettle();
    expect(state.isBookmarked('saptapadi'), isTrue);

    await tester.ensureVisible(find.text('Mark as learned'));
    await tester.tap(find.text('Mark as learned'));
    await tester.pumpAndSettle();
    expect(state.isLearned('saptapadi'), isTrue);
    expect(find.text('Marked as learned'), findsOneWidget);
  });

  testWidgets('Explore shows an empty state for searches without matches', (WidgetTester tester) async {
    final AppState state = await buildState();
    await tester.pumpWidget(VivahaApp(state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Explore'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'zzzzzz');
    await tester.pumpAndSettle();
    expect(find.text('No customs match your filters'), findsOneWidget);

    await tester.tap(find.widgetWithText(FilledButton, 'Clear filters'));
    await tester.pumpAndSettle();
    expect(find.text('${kCustoms.length} of ${kCustoms.length} customs'), findsOneWidget);
  });

  testWidgets('a full regional quiz can be completed and is saved', (WidgetTester tester) async {
    final AppState state = await buildState();
    await tester.pumpWidget(VivahaApp(state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Quiz'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Europe'));
    await tester.pumpAndSettle();
    expect(find.text('4 questions available for Europe.'), findsOneWidget);

    await tester.tap(find.text('Start quiz'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Question 1 of'), findsOneWidget);

    final Finder quizScrollable = find
        .descendant(of: find.byType(QuizScreen), matching: find.byType(Scrollable))
        .first;

    for (int i = 0; i < 5; i++) {
      final Finder option = find.byKey(const ValueKey<String>('quiz-option-0'));
      if (option.evaluate().isEmpty) break;
      await tester.ensureVisible(option);
      await tester.pumpAndSettle();
      await tester.tap(option);
      await tester.pumpAndSettle();

      expect(find.textContaining('From: '), findsOneWidget);

      final Finder next = find.byWidgetPredicate(
        (Widget widget) =>
            widget is Text &&
            (widget.data == 'Next question' || widget.data == 'See my results'),
      );
      await tester.scrollUntilVisible(next, 200, scrollable: quizScrollable);
      await tester.pumpAndSettle();
      await tester.tap(next);
      await tester.pumpAndSettle();

      if (find.text('Review your answers').evaluate().isNotEmpty) {
        break;
      }
    }

    expect(find.text('Review your answers'), findsOneWidget);
    expect(state.quizResults.length, 1);
    expect(state.quizResults.first.region, 'Europe');
    expect(state.quizResults.first.total, 4);
  });

  testWidgets('theme button cycles through light, dark and system', (WidgetTester tester) async {
    final AppState state = await buildState();
    await tester.pumpWidget(VivahaApp(state: state));
    await tester.pumpAndSettle();

    await tester.tap(find.byTooltip('Theme: system (tap to change)'));
    await tester.pumpAndSettle();
    expect(state.themeMode, ThemeMode.light);

    await tester.tap(find.byTooltip('Theme: light (tap to change)'));
    await tester.pumpAndSettle();
    expect(state.themeMode, ThemeMode.dark);

    await tester.tap(find.byTooltip('Theme: dark (tap to change)'));
    await tester.pumpAndSettle();
    expect(state.themeMode, ThemeMode.system);
  });
}
