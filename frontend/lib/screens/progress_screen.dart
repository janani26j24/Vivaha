import 'package:flutter/material.dart';

import '../app.dart';
import '../data/customs_data.dart';
import '../models/custom.dart';
import '../models/quiz_result.dart';
import '../services/app_state.dart';
import '../widgets/attempt_tile.dart';
import '../widgets/custom_card.dart';
import '../widgets/empty_state.dart';
import '../widgets/section_header.dart';
import '../widgets/stat_card.dart';
import 'custom_detail_screen.dart';

/// Progress tab: learning stats, saved customs, quiz history and reset.
class ProgressScreen extends StatelessWidget {
  const ProgressScreen({super.key});

  Future<void> _confirmReset(BuildContext context, AppState state) async {
    final bool? confirmed = await showDialog<bool>(
      context: context,
      builder: (BuildContext dialogContext) {
        return AlertDialog(
          title: const Text('Reset learning progress?'),
          content: const Text(
            'This clears the customs you marked as learned, your bookmarks, quiz history and streak on this device. Your theme choice is kept.',
          ),
          actions: <Widget>[
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('Reset'),
            ),
          ],
        );
      },
    );
    if (confirmed == true) {
      await state.resetProgress();
    }
  }

  @override
  Widget build(BuildContext context) {
    final AppState state = AppScope.of(context);
    final ThemeData theme = Theme.of(context);
    final int total = kCustoms.length;
    final int learnedCount = state.learnedIds.length;
    final double progress = total == 0 ? 0 : learnedCount / total;
    final List<WeddingCustom> saved = kCustoms
        .where((WeddingCustom c) => state.isBookmarked(c.id))
        .toList();
    final List<QuizResult> results = state.quizResults;

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: <Widget>[
        Text(
          'Your progress',
          style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        Text(
          'Everything is stored on this device and works offline.',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 16),
        LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) {
            final double half = (constraints.maxWidth - 12) / 2;
            return Wrap(
              spacing: 12,
              runSpacing: 12,
              children: <Widget>[
                SizedBox(
                  width: half,
                  child: StatCard(
                    icon: Icons.school,
                    label: 'Learned',
                    value: '$learnedCount/$total',
                  ),
                ),
                SizedBox(
                  width: half,
                  child: StatCard(
                    icon: Icons.bookmark,
                    label: 'Saved',
                    value: '${saved.length}',
                  ),
                ),
                SizedBox(
                  width: half,
                  child: StatCard(
                    icon: Icons.local_fire_department,
                    label: 'Day streak',
                    value: '${state.streak}',
                  ),
                ),
                SizedBox(
                  width: half,
                  child: StatCard(
                    icon: Icons.emoji_events,
                    label: 'Best quiz',
                    value: results.isEmpty ? '—' : '${state.bestQuizPercent}%',
                  ),
                ),
              ],
            );
          },
        ),
        const SizedBox(height: 18),
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: LinearProgressIndicator(
            value: progress,
            minHeight: 8,
            backgroundColor: theme.colorScheme.surfaceContainerHighest,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          '${(progress * 100).round()}% of the offline library learned',
          style: theme.textTheme.bodySmall?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
          ),
        ),
        const SectionHeader(
          title: 'Saved customs',
          subtitle: 'Your bookmarked traditions for quick revisiting',
        ),
        if (saved.isEmpty)
          const EmptyState(
            icon: Icons.bookmark_border,
            title: 'No saved customs yet',
            message: 'Tap the bookmark icon on any custom to keep it here for later.',
          )
        else
          ...saved.map((WeddingCustom custom) {
            return CustomCard(
              custom: custom,
              learned: state.isLearned(custom.id),
              bookmarked: true,
              onTap: () => openCustomDetail(context, custom.id),
              onToggleBookmark: () => state.toggleBookmark(custom.id),
            );
          }),
        const SectionHeader(
          title: 'Quiz history',
          subtitle: 'Your most recent attempts',
        ),
        if (results.isEmpty)
          const EmptyState(
            icon: Icons.quiz,
            title: 'No quizzes taken yet',
            message: 'Head to the Quiz tab to test what you have learned.',
          )
        else
          ...results
              .take(10)
              .map((QuizResult result) => AttemptTile(result: result)),
        const SizedBox(height: 20),
        OutlinedButton.icon(
          onPressed: () => _confirmReset(context, state),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(50),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
          icon: const Icon(Icons.delete_outline),
          label: const Text('Reset learning progress'),
        ),
      ],
    );
  }
}
