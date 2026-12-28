import 'dart:convert';

import 'package:flutter/material.dart';

import '../models/quiz_result.dart';
import 'progress_store.dart';

/// Holds everything the learner has done and saves it locally after each change.
class AppState extends ChangeNotifier {
  AppState({required ProgressStore store, DateTime Function()? clock})
      : _store = store,
        _clock = clock ?? DateTime.now;

  static const String _learnedKey = 'learned_ids';
  static const String _bookmarkedKey = 'bookmarked_ids';
  static const String _quizKey = 'quiz_results';
  static const String _streakKey = 'streak';
  static const String _lastDayKey = 'last_active_day';
  static const String _themeKey = 'theme_mode';

  final ProgressStore _store;
  final DateTime Function() _clock;

  final Set<String> _learnedIds = <String>{};
  final Set<String> _bookmarkedIds = <String>{};
  final List<QuizResult> _quizResults = <QuizResult>[];
  int _streakCount = 0;
  String? _lastActiveDay;
  ThemeMode _themeMode = ThemeMode.system;

  Set<String> get learnedIds => Set<String>.unmodifiable(_learnedIds);
  Set<String> get bookmarkedIds => Set<String>.unmodifiable(_bookmarkedIds);
  List<QuizResult> get quizResults => List<QuizResult>.unmodifiable(_quizResults);
  ThemeMode get themeMode => _themeMode;
  DateTime get now => _clock();

  bool isLearned(String id) => _learnedIds.contains(id);
  bool isBookmarked(String id) => _bookmarkedIds.contains(id);

  /// Consecutive days with at least one learning activity, or 0 if the streak lapsed.
  int get streak {
    final String? lastDay = _lastActiveDay;
    if (lastDay == null) return 0;
    final DateTime today = _clock();
    final String todayKey = _dayKey(today);
    final String yesterdayKey = _dayKey(
      DateTime(today.year, today.month, today.day - 1),
    );
    if (lastDay == todayKey || lastDay == yesterdayKey) {
      return _streakCount;
    }
    return 0;
  }

  /// Best quiz percentage (0-100) across all attempts.
  int get bestQuizPercent {
    int best = 0;
    for (final QuizResult result in _quizResults) {
      if (result.total > 0 && result.percentRounded > best) {
        best = result.percentRounded;
      }
    }
    return best;
  }

  /// Loads saved progress. Corrupt values are ignored rather than crashing.
  Future<void> load() async {
    _learnedIds
      ..clear()
      ..addAll(_decodeStringSet(await _store.read(_learnedKey)));
    _bookmarkedIds
      ..clear()
      ..addAll(_decodeStringSet(await _store.read(_bookmarkedKey)));
    _quizResults
      ..clear()
      ..addAll(_decodeQuizResults(await _store.read(_quizKey)));

    final int? storedStreak = int.tryParse((await _store.read(_streakKey)) ?? '');
    _streakCount = storedStreak ?? 0;
    _lastActiveDay = await _store.read(_lastDayKey);

    final String? storedMode = await _store.read(_themeKey);
    _themeMode = ThemeMode.values.firstWhere(
      (ThemeMode mode) => mode.name == storedMode,
      orElse: () => ThemeMode.system,
    );
    notifyListeners();
  }

  /// Marks a custom as learned or not learned. Marking it learned counts as
  /// today's learning activity for the streak.
  Future<void> setLearned(String id, bool learned) async {
    final bool changed = learned ? _learnedIds.add(id) : _learnedIds.remove(id);
    if (!changed) return;
    if (learned) _registerActivity();
    await _store.write(_learnedKey, jsonEncode(_learnedIds.toList()));
    if (learned) await _persistActivity();
    notifyListeners();
  }

  /// Saves or removes a custom from the learner's bookmarks.
  Future<void> toggleBookmark(String id) async {
    if (!_bookmarkedIds.remove(id)) {
      _bookmarkedIds.add(id);
    }
    await _store.write(_bookmarkedKey, jsonEncode(_bookmarkedIds.toList()));
    notifyListeners();
  }

  /// Stores a finished quiz attempt and counts it as today's learning activity.
  Future<void> recordQuiz({
    required int score,
    required int total,
    required String region,
  }) async {
    final QuizResult result = QuizResult(
      takenAt: _clock(),
      score: score,
      total: total,
      region: region,
    );
    _quizResults.insert(0, result);
    _registerActivity();
    await _store.write(
      _quizKey,
      jsonEncode(_quizResults.map((QuizResult r) => r.toJson()).toList()),
    );
    await _persistActivity();
    notifyListeners();
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    if (_themeMode == mode) return;
    _themeMode = mode;
    await _store.write(_themeKey, mode.name);
    notifyListeners();
  }

  /// Clears learning progress but keeps the chosen theme.
  Future<void> resetProgress() async {
    _learnedIds.clear();
    _bookmarkedIds.clear();
    _quizResults.clear();
    _streakCount = 0;
    _lastActiveDay = null;
    await _store.remove(_learnedKey);
    await _store.remove(_bookmarkedKey);
    await _store.remove(_quizKey);
    await _store.remove(_streakKey);
    await _store.remove(_lastDayKey);
    notifyListeners();
  }

  void _registerActivity() {
    final DateTime today = _clock();
    final String todayKey = _dayKey(today);
    if (_lastActiveDay == todayKey) return;
    final String yesterdayKey = _dayKey(
      DateTime(today.year, today.month, today.day - 1),
    );
    _streakCount = _lastActiveDay == yesterdayKey ? _streakCount + 1 : 1;
    _lastActiveDay = todayKey;
  }

  Future<void> _persistActivity() async {
    await _store.write(_streakKey, '$_streakCount');
    final String? lastDay = _lastActiveDay;
    if (lastDay != null) {
      await _store.write(_lastDayKey, lastDay);
    }
  }

  static Set<String> _decodeStringSet(String? raw) {
    if (raw == null || raw.isEmpty) return <String>{};
    try {
      final Object? decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded.whereType<String>().toSet();
      }
    } catch (_) {
      // Ignore malformed stored data.
    }
    return <String>{};
  }

  static List<QuizResult> _decodeQuizResults(String? raw) {
    if (raw == null || raw.isEmpty) return <QuizResult>[];
    try {
      final Object? decoded = jsonDecode(raw);
      if (decoded is List) {
        final List<QuizResult> results = <QuizResult>[];
        for (final Object? item in decoded) {
          if (item is Map) {
            try {
              results.add(
                QuizResult.fromJson(Map<String, dynamic>.from(item)),
              );
            } catch (_) {
              // Skip a single malformed result but keep the rest.
            }
          }
        }
        return results;
      }
    } catch (_) {
      // Ignore malformed stored data.
    }
    return <QuizResult>[];
  }

  static String _dayKey(DateTime date) {
    final String month = date.month.toString().padLeft(2, '0');
    final String day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }
}
