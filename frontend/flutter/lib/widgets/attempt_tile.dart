import 'package:flutter/material.dart';

import '../models/quiz_result.dart';
import '../utils/date_format.dart';

/// One row in the quiz history list.
class AttemptTile extends StatelessWidget {
  const AttemptTile({super.key, required this.result});

  final QuizResult result;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final bool strong = result.total > 0 && result.percentage >= 0.6;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: theme.colorScheme.outlineVariant),
      ),
      child: Row(
        children: <Widget>[
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: strong
                  ? theme.colorScheme.primaryContainer
                  : theme.colorScheme.tertiaryContainer,
              shape: BoxShape.circle,
            ),
            child: Icon(
              strong ? Icons.emoji_events : Icons.school,
              size: 20,
              color: strong
                  ? theme.colorScheme.onPrimaryContainer
                  : theme.colorScheme.onTertiaryContainer,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Text(
                  '${result.score} / ${result.total} correct (${result.percentRounded}%)',
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(
                  '${result.region} · ${shortDate(result.takenAt)}',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
