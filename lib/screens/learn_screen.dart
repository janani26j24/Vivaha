import 'package:flutter/material.dart';

import '../app.dart';
import '../data/customs_data.dart';
import '../models/custom.dart';
import '../services/app_state.dart';
import '../utils/daily_custom.dart';
import '../widgets/category_badge.dart';
import '../widgets/category_style.dart';
import '../widgets/custom_card.dart';
import '../widgets/section_header.dart';
import 'custom_detail_screen.dart';
import 'custom_list_screen.dart';

/// Home tab: daily custom, next lessons and category shortcuts.
class LearnScreen extends StatelessWidget {
  const LearnScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final AppState state = AppScope.of(context);
    final ThemeData theme = Theme.of(context);
    final WeddingCustom daily = customOfTheDay(state.now);
    final int learnedCount = state.learnedIds.length;
    final int total = kCustoms.length;
    final double progress = total == 0 ? 0 : learnedCount / total;
    final List<WeddingCustom> nextUp = kCustoms
        .where((WeddingCustom c) => !state.isLearned(c.id))
        .take(3)
        .toList();

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
      children: <Widget>[
        Text(
          'Traditions worth learning',
          style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        Text(
          'Explore wedding customs from around the world, one story at a time.',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: theme.colorScheme.onSurfaceVariant,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 16),
        _ProgressSummaryCard(
          learnedCount: learnedCount,
          total: total,
          progress: progress,
          streak: state.streak,
          onExplore: () => openCustomList(
            context,
            title: 'All customs',
            customs: kCustoms,
          ),
        ),
        const SectionHeader(
          title: 'Custom of the day',
          subtitle: 'A fresh tradition to discover each day',
        ),
        _DailyCustomCard(
          custom: daily,
          onOpen: () => openCustomDetail(context, daily.id),
        ),
        const SectionHeader(
          title: 'Continue learning',
          subtitle: 'Pick up with customs you have not marked as learned yet',
        ),
        if (nextUp.isEmpty)
          _AllDoneCard(learnedCount: learnedCount)
        else
          ...nextUp.map((WeddingCustom custom) {
            return CustomCard(
              custom: custom,
              learned: state.isLearned(custom.id),
              bookmarked: state.isBookmarked(custom.id),
              onTap: () => openCustomDetail(context, custom.id),
              onToggleBookmark: () => state.toggleBookmark(custom.id),
            );
          }),
        const SectionHeader(title: 'Browse by category'),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: kCategories.map((String category) {
            final CategoryStyle style = categoryStyle(category);
            final List<WeddingCustom> items = kCustoms
                .where((WeddingCustom c) => c.category == category)
                .toList();
            return ActionChip(
              avatar: Icon(style.icon, size: 18, color: style.foreground),
              label: Text('$category (${items.length})'),
              onPressed: () => openCustomList(
                context,
                title: category,
                customs: items,
              ),
            );
          }).toList(),
        ),
      ],
    );
  }
}

class _ProgressSummaryCard extends StatelessWidget {
  const _ProgressSummaryCard({
    required this.learnedCount,
    required this.total,
    required this.progress,
    required this.streak,
    required this.onExplore,
  });

  final int learnedCount;
  final int total;
  final double progress;
  final int streak;
  final VoidCallback onExplore;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: theme.colorScheme.primary,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  'Your learning journey',
                  style: theme.textTheme.titleMedium?.copyWith(
                    color: theme.colorScheme.onPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              Icon(
                Icons.local_fire_department,
                color: theme.colorScheme.onPrimary,
                size: 20,
              ),
              const SizedBox(width: 4),
              Text(
                '$streak day${streak == 1 ? '' : 's'}',
                style: theme.textTheme.labelLarge?.copyWith(
                  color: theme.colorScheme.onPrimary,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            '$learnedCount of $total customs learned',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onPrimary,
            ),
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress,
              minHeight: 8,
              color: theme.colorScheme.onPrimary,
              backgroundColor: theme.colorScheme.primaryContainer,
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: onExplore,
            style: FilledButton.styleFrom(
              backgroundColor: theme.colorScheme.onPrimary,
              foregroundColor: theme.colorScheme.primary,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            icon: const Icon(Icons.explore, size: 18),
            label: const Text('Browse all customs'),
          ),
        ],
      ),
    );
  }
}

class _DailyCustomCard extends StatelessWidget {
  const _DailyCustomCard({required this.custom, required this.onOpen});

  final WeddingCustom custom;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    final CategoryStyle style = categoryStyle(custom.category);
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: theme.colorScheme.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: style.background,
                  shape: BoxShape.circle,
                ),
                child: Icon(style.icon, size: 24, color: style.foreground),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      custom.title,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${custom.culture} · ${custom.region}',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            custom.summary,
            style: theme.textTheme.bodyMedium?.copyWith(height: 1.45),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[
              CategoryBadge(category: custom.category),
              TextButton.icon(
                onPressed: onOpen,
                icon: const Icon(Icons.arrow_forward, size: 18),
                label: const Text('Read more'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _AllDoneCard extends StatelessWidget {
  const _AllDoneCard({required this.learnedCount});

  final int learnedCount;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.secondaryContainer,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Row(
        children: <Widget>[
          Icon(
            Icons.emoji_events,
            color: theme.colorScheme.onSecondaryContainer,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'You have marked all $learnedCount customs as learned. Revisit any of them in Explore or test yourself with a quiz.',
              style: theme.textTheme.bodyMedium?.copyWith(
                color: theme.colorScheme.onSecondaryContainer,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
