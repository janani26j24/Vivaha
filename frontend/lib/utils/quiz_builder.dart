import 'dart:math';

import '../data/customs_data.dart';
import '../data/quiz_data.dart';
import '../models/custom.dart';
import '../models/quiz_question.dart';

/// Number of questions in one quiz round.
const int kQuizQuestionCount = 5;

/// Questions that belong to [region], or every question for [kAllRegions].
List<QuizQuestion> questionsForRegion(String region) {
  if (region == kAllRegions) {
    return List<QuizQuestion>.of(kQuizQuestions);
  }
  return kQuizQuestions
      .where((QuizQuestion q) => customById(q.customId)?.region == region)
      .toList();
}

/// Picks up to [count] random questions for [region] without duplicates.
List<QuizQuestion> pickQuizQuestions({
  required String region,
  int count = kQuizQuestionCount,
  Random? random,
}) {
  final List<QuizQuestion> pool = questionsForRegion(region);
  pool.shuffle(random ?? Random());
  return pool.take(count).toList();
}
