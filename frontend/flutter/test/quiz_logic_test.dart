import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:vivaha/data/customs_data.dart';
import 'package:vivaha/data/quiz_data.dart';
import 'package:vivaha/models/custom.dart';
import 'package:vivaha/models/quiz_question.dart';
import 'package:vivaha/utils/quiz_builder.dart';

void main() {
  group('quiz bank', () {
    test('question ids are unique', () {
      final Set<String> ids = kQuizQuestions.map((QuizQuestion q) => q.id).toSet();
      expect(ids.length, kQuizQuestions.length);
    });

    test('every question is well formed', () {
      for (final QuizQuestion q in kQuizQuestions) {
        expect(customById(q.customId), isNotNull, reason: q.id);
        expect(q.prompt.trim(), isNotEmpty, reason: q.id);
        expect(q.options.length, greaterThanOrEqualTo(3), reason: q.id);
        expect(q.options.toSet().length, q.options.length, reason: '${q.id} has duplicate options');
        expect(q.correctIndex, inInclusiveRange(0, q.options.length - 1), reason: q.id);
        expect(q.explanation.trim(), isNotEmpty, reason: q.id);
      }
    });

    test('every region and the mixed bank have quiz questions', () {
      expect(questionsForRegion(kAllRegions).length, kQuizQuestions.length);
      for (final String region in kRegions) {
        expect(questionsForRegion(region), isNotEmpty, reason: region);
      }
    });

    test('unknown region returns no questions', () {
      expect(questionsForRegion('Atlantis'), isEmpty);
    });
  });

  group('pickQuizQuestions', () {
    test('returns at most the requested count with no duplicates', () {
      final List<QuizQuestion> picked = pickQuizQuestions(
        region: kAllRegions,
        count: 5,
        random: Random(7),
      );
      expect(picked.length, 5);
      expect(picked.map((QuizQuestion q) => q.id).toSet().length, 5);
    });

    test('only returns questions from the chosen region', () {
      for (final String region in kRegions) {
        final List<QuizQuestion> picked = pickQuizQuestions(
          region: region,
          count: kQuizQuestionCount,
          random: Random(3),
        );
        expect(picked.length, lessThanOrEqualTo(kQuizQuestionCount));
        expect(picked.length, lessThanOrEqualTo(questionsForRegion(region).length));
        for (final QuizQuestion q in picked) {
          expect(customById(q.customId)?.region, region);
        }
      }
    });

    test('same seed gives the same quiz', () {
      final List<String> first = pickQuizQuestions(
        region: kAllRegions,
        count: 5,
        random: Random(42),
      ).map((QuizQuestion q) => q.id).toList();
      final List<String> second = pickQuizQuestions(
        region: kAllRegions,
        count: 5,
        random: Random(42),
      ).map((QuizQuestion q) => q.id).toList();
      expect(first, second);
    });
  });
}
