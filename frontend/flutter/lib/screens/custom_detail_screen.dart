import 'package:flutter/material.dart';

import '../app.dart';
import '../data/customs_data.dart';
import '../models/custom.dart';
import '../services/app_state.dart';
import '../widgets/category_badge.dart';
import '../widgets/category_style.dart';

/// Opens the detail page for one custom.
void openCustomDetail(BuildContext context, String customId) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (BuildContext context) => CustomDetailScreen(customId: customId),
    ),
  );
}

/// Full lesson for a single wedding custom.
class CustomDetailScreen extends StatelessWidget {
  const CustomDetailScreen({super.key, required this.customId});

  final String customId;

  @override
  Widget build(BuildContext context) {
    final WeddingCustom? custom = customById(customId);
    if (custom == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Custom not found'), centerTitle: false),
        body: const Center(
          child: Text('This custom is not part of the offline library.'),
        ),
      );
    }

    final AppState state = AppScope.of(context);
    final ThemeData theme = Theme.of(context);
    final CategoryStyle style = categoryStyle(custom.category);
    final bool learned = state.isLearned(custom.id);
    final bool bookmarked = state.isBookmarked(custom.id);
    final List<WeddingCustom> related = custom.relatedIds
        .map(customById)
        .whereType<WeddingCustom>()
        .toList();

    return Scaffold(
      appBar: AppBar(
        centerTitle: false,
        title: Text(custom.title, overflow: TextOverflow.ellipsis),
        actions: <Widget>[
          IconButton(
            tooltip: bookmarked ? 'Remove bookmark' : 'Bookmark',
            icon: Icon(bookmarked ? Icons.bookmark : Icons.bookmark_border),
            onPressed: () => state.toggleBookmark(custom.id),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: <Widget>[
          Container(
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
                      width: 52,
                      height: 52,
                      decoration: BoxDecoration(
                        color: style.background,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(style.icon, color: style.foreground, size: 26),
                    ),
                    const SizedBox(width: 12),
                    Flexible(child: CategoryBadge(category: custom.category)),
                  ],
                ),
                const SizedBox(height: 14),
                Text(
                  custom.title,
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${custom.culture} · ${custom.region}',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  custom.summary,
                  style: theme.textTheme.bodyLarge?.copyWith(height: 1.45),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: () => state.setLearned(custom.id, !learned),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
            ),
            icon: Icon(
              learned ? Icons.check_circle : Icons.check_circle_outline,
            ),
            label: Text(learned ? 'Marked as learned' : 'Mark as learned'),
          ),
          _DetailSection(
            title: 'What it means',
            icon: Icons.lightbulb_outline,
            child: Text(
              custom.meaning,
              style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
            ),
          ),
          _DetailSection(
            title: 'How it is practiced',
            icon: Icons.menu_book,
            child: Column(
              children: custom.howItIsPracticed
                  .map((String step) => _Bullet(text: step))
                  .toList(),
            ),
          ),
          _DetailSection(
            title: 'Etiquette & respect',
            icon: Icons.people_outline,
            child: Column(
              children: custom.etiquette
                  .map((String tip) => _Bullet(text: tip))
                  .toList(),
            ),
          ),
          if (related.isNotEmpty)
            _DetailSection(
              title: 'Related customs',
              icon: Icons.auto_stories,
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: related.map((WeddingCustom item) {
                  return ActionChip(
                    avatar: Icon(categoryStyle(item.category).icon, size: 18),
                    label: Text(item.title),
                    onPressed: () => openCustomDetail(context, item.id),
                  );
                }).toList(),
              ),
            ),
          const SizedBox(height: 12),
          Text(
            'Traditions vary between families and communities. This guide is an introduction, not a rulebook.',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailSection extends StatelessWidget {
  const _DetailSection({
    required this.title,
    required this.icon,
    required this.child,
  });

  final String title;
  final IconData icon;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(icon, size: 20, color: theme.colorScheme.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );
  }
}

class _Bullet extends StatelessWidget {
  const _Bullet({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final ThemeData theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Padding(
            padding: const EdgeInsets.only(top: 7, right: 10),
            child: Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(
                color: theme.colorScheme.primary,
                shape: BoxShape.circle,
              ),
            ),
          ),
          Expanded(
            child: Text(
              text,
              style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
            ),
          ),
        ],
      ),
    );
  }
}
