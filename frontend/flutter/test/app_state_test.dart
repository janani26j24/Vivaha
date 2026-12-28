import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:vivaha/models/custom.dart';
import 'package:vivaha/services/app_state.dart';
import 'package:vivaha/services/progress_store.dart';

void main() {
  late InMemoryProgressStore store;
  late DateTime now;

  AppState makeState() => AppState(store: store, clock: () => now);

  setUp(() {
    store = InMemoryProgressStore();
    now = DateTime(2026, 5, 1, 10);
  });

  test('starts empty', () async {
    final AppState state = makeState();
    await state.load();
    expect(state.learnedIds, isEmpty);
    expect(state.bookmarkedIds, isEmpty);
    expect(state.quizResults, isEmpty);
    expect(state.streak, 0);
    expect(state.bestQuizPercent, 0);
    expect(state.themeMode, ThemeMode.system);
  });

  test('marking a custom learned persists and reloads', () async {
    final AppState state = makeState();
    await state.load();
    await state.setLearned('haldi', true);
    expect(state.isLearned('haldi'), isTrue);
    expect(state.streak, 1);

    final AppState reloaded = makeState();
    await reloaded.load();
    expect(reloaded.isLearned('haldi'), isTrue);
    expect(reloaded.streak, 1);

    await reloaded.setLearned('haldi', false);
    expect(reloaded.isLearned('haldi'), isFalse);
  });

  test('bookmarks toggle and persist', () async {
    final AppState state = makeState();
    await state.load();
    await state.toggleBookmark('mehndi');
    expect(state.isBookmarked('mehndi'), isTrue);

    final AppState reloaded = makeState();
    await reloaded.load();
    expect(reloaded.isBookmarked('mehndi'), isTrue);

    await reloaded.toggleBookmark('mehndi');
    expect(reloaded.isBookmarked('mehndi'), isFalse);
  });

  test('quiz results are recorded newest first and persist', () async {
    final AppState state = makeState();
    await state.load();
    await state.recordQuiz(score: 3, total: 5, region: kAllRegions);
    now = DateTime(2026, 5, 1, 11);
    await state.recordQuiz(score: 5, total: 5, region: 'Europe');

    expect(state.quizResults.length, 2);
    expect(state.quizResults.first.region, 'Europe');
    expect(state.quizResults.first.score, 5);
    expect(state.bestQuizPercent, 100);

    final AppState reloaded = makeState();
    await reloaded.load();
    expect(reloaded.quizResults.length, 2);
    expect(reloaded.quizResults.first.region, 'Europe');
    expect(reloaded.quizResults.last.score, 3);
    expect(reloaded.bestQuizPercent, 100);
    expect(reloaded.streak, 1);
  });

  test('streak counts consecutive days and lapses after a missed day', () async {
    final AppState state = makeState();
    await state.load();

    await state.setLearned('haldi', true);
    expect(state.streak, 1);

    now = DateTime(2026, 5, 2, 9);
    await state.setLearned('mehndi', true);
    expect(state.streak, 2);

    await state.setLearned('saptapadi', true);
    expect(state.streak, 2);

    now = DateTime(2026, 5, 4, 9);
    expect(state.streak, 0);

    await state.setLearned('baraat', true);
    expect(state.streak, 1);
  });

  test('quiz attempts also count toward the streak', () async {
    final AppState state = makeState();
    await state.load();
    await state.setLearned('haldi', true);

    now = DateTime(2026, 5, 2, 8);
    await state.recordQuiz(score: 4, total: 5, region: 'Europe');
    expect(state.streak, 2);
  });

  test('theme choice persists and survives resetProgress', () async {
    final AppState state = makeState();
    await state.load();
    await state.setLearned('haldi', true);
    await state.setThemeMode(ThemeMode.dark);
    expect(state.themeMode, ThemeMode.dark);

    final AppState reloaded = makeState();
    await reloaded.load();
    expect(reloaded.themeMode, ThemeMode.dark);

    await reloaded.resetProgress();
    expect(reloaded.learnedIds, isEmpty);
    expect(reloaded.quizResults, isEmpty);
    expect(reloaded.streak, 0);
    expect(reloaded.themeMode, ThemeMode.dark);

    final AppState afterReset = makeState();
    await afterReset.load();
    expect(afterReset.learnedIds, isEmpty);
    expect(afterReset.themeMode, ThemeMode.dark);
  });

  test('corrupt stored values are ignored safely', () async {
    await store.write('learned_ids', 'not json');
    await store.write('quiz_results', '{"bad": true}');
    await store.write('streak', 'abc');
    await store.write('theme_mode', 'neon');

    final AppState state = makeState();
    await state.load();
    expect(state.learnedIds, isEmpty);
    expect(state.quizResults, isEmpty);
    expect(state.streak, 0);
    expect(state.themeMode, ThemeMode.system);
  });

  test('skips malformed quiz result entries but keeps valid ones', () async {
    await store.write(
      'quiz_results',
      '[{"takenAt": "2026-05-01T10:00:00.000", "score": 4, "total": 5, "region": "Europe"}, {"score": "bad"}]',
    );
    final AppState state = makeState();
    await state.load();
    expect(state.quizResults.length, 1);
    expect(state.quizResults.first.score, 4);
  });
}
