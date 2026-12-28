import 'package:flutter/material.dart';

import '../app.dart';
import '../models/custom.dart';
import '../services/app_state.dart';
import '../widgets/custom_card.dart';
import '../widgets/empty_state.dart';
import 'custom_detail_screen.dart';

/// Opens a pushed list of customs, such as one category or the full library.
void openCustomList(
  BuildContext context, {
  required String title,
  required List<WeddingCustom> customs,
}) {
  Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (BuildContext context) =>
          CustomListScreen(title: title, customs: customs),
    ),
  );
}

class CustomListScreen extends StatelessWidget {
  const CustomListScreen({super.key, required this.title, required this.customs});

  final String title;
  final List<WeddingCustom> customs;

  @override
  Widget build(BuildContext context) {
    final AppState state = AppScope.of(context);
    final ThemeData theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(centerTitle: false, title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: <Widget>[
          Text(
            '${customs.length} custom${customs.length == 1 ? '' : 's'}',
            style: theme.textTheme.labelLarge?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 12),
          if (customs.isEmpty)
            const EmptyState(
              icon: Icons.menu_book,
              title: 'Nothing here yet',
              message: 'There are no customs in this list.',
            )
          else
            ...customs.map((WeddingCustom custom) {
              return CustomCard(
                custom: custom,
                learned: state.isLearned(custom.id),
                bookmarked: state.isBookmarked(custom.id),
                onTap: () => openCustomDetail(context, custom.id),
                onToggleBookmark: () => state.toggleBookmark(custom.id),
              );
            }),
        ],
      ),
    );
  }
}
