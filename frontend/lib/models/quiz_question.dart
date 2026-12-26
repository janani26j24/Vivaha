/// A single multiple-choice question about a wedding custom.
class QuizQuestion {
  const QuizQuestion({
    required this.id,
    required this.customId,
    required this.prompt,
    required this.options,
    required this.correctIndex,
    required this.explanation,
  });

  final String id;
  final String customId;
  final String prompt;
  final List<String> options;
  final int correctIndex;
  final String explanation;

  bool isCorrect(int optionIndex) => optionIndex == correctIndex;

  String get correctAnswer => options[correctIndex];
}
