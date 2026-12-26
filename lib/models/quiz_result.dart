import 'custom.dart';

/// One completed quiz attempt.
class QuizResult {
  const QuizResult({
    required this.takenAt,
    required this.score,
    required this.total,
    required this.region,
  });

  final DateTime takenAt;
  final int score;
  final int total;
  final String region;

  double get percentage => total == 0 ? 0 : score / total;

  int get percentRounded => (percentage * 100).round();

  Map<String, dynamic> toJson() => <String, dynamic>{
        'takenAt': takenAt.toIso8601String(),
        'score': score,
        'total': total,
        'region': region,
      };

  factory QuizResult.fromJson(Map<String, dynamic> json) {
    return QuizResult(
      takenAt: DateTime.parse(json['takenAt'] as String),
      score: (json['score'] as num).toInt(),
      total: (json['total'] as num).toInt(),
      region: (json['region'] as String?) ?? kAllRegions,
    );
  }
}
