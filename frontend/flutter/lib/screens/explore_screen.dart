import 'package:flutter/material.dart';

import '../app.dart';
import '../models/custom.dart';
import '../services/app_state.dart';
import '../widgets/custom_card.dart';
import '../widgets/empty_state.dart';
import 'custom_detail_screen.dart';

/// Searchable, filterable library of every bundled custom.
class ExploreScreen extends StatefulWidget {
  const ExploreScreen({super.key});

  @override
  State<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends State<ExploreScreen> {
  final TextEditingController _searchController = TextEditingController();
  String _query = '';
  String _region = kAllRegions;
  String _category = kAllCategories;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<WeddingCustom> get _filtered {
    final String query = _query.trim().toLowerCase();
    return kCustoms.where((WeddingCustom c) {
      final bool matchesRegion = _region == kAllRegions || c.region == _region;
      final bool matchesCategory =
          _category == kAllCategories || c.category == _category;
      final bool matchesQuery = query.isEmpty ||
          c.title.toLowerCase().contains(query) ||
          c.culture.toLowerCase().contains(query) ||
          c.region.toLowerCase().contains(query) ||
          c.category.toLowerCase().contains(query) ||
          c.summary.toLowerCase().contains(query);
      return matchesRegion && matchesCategory && matchesQuery;
    }).toList();
  }

  void _clearFilters() {
    _searchController.clear();
    setState(() {
      _query = '';
      _region = kAllRegions;
      _category = kAllCategories;
    });
  }

  @override
  Widget build(BuildContext context) {
    final AppState state = AppScope.of(context);
    final ThemeData theme = Theme.of(context);
    final List<WeddingCustom> results = _filtered;
    final bool hasFilters = _query.trim().isNotEmpty ||
        _region != kAllRegions ||
        _category != kAllCategories;

    return Column(
      children: <Widget>[
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
          child: TextField(
            controller: _searchController,
            onChanged: (String value) => setState(() => _query = value),
            textInputAction: TextInputAction.search,
            decoration: InputDecoration(
              hintText: 'Search customs, cultures or regions',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: _query.isEmpty
                  ? null
                  : IconButton(
                      tooltip: 'Clear search',
                      icon: const Icon(Icons.close),
                      onPressed: () {
                        _searchController.clear();
                        setState(() => _query = '');
                      },
                    ),
              filled: true,
              fillColor: theme.colorScheme.surfaceContainerLow,
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: theme.colorScheme.outlineVariant),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(color: theme.colorScheme.outlineVariant),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(16),
                borderSide: BorderSide(
                  color: theme.colorScheme.primary,
                  width: 1.6,
                ),
              ),
            ),
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: <Widget>[
              for (final String region in <String>[kAllRegions, ...kRegions])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(region),
                    selected: _region == region,
                    onSelected: (bool selected) {
                      setState(() => _region = selected ? region : kAllRegions);
                    },
                  ),
                ),
            ],
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: <Widget>[
              for (final String category in <String>[
                kAllCategories,
                ...kCategories,
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(category),
                    selected: _category == category,
                    onSelected: (bool selected) {
                      setState(() {
                        _category = selected ? category : kAllCategories;
                      });
                    },
                  ),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 8, 0),
          child: Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  '${results.length} of ${kCustoms.length} customs',
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
              if (hasFilters)
                TextButton(
                  onPressed: _clearFilters,
                  child: const Text('Clear filters'),
                ),
            ],
          ),
        ),
        Expanded(
          child: results.isEmpty
              ? ListView(
                  children: <Widget>[
                    EmptyState(
                      icon: Icons.search,
                      title: 'No customs match your filters',
                      message:
                          'Try a different search word or browse all regions and categories.',
                      actionLabel: 'Clear filters',
                      onAction: _clearFilters,
                    ),
                  ],
                )
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                  itemCount: results.length,
                  itemBuilder: (BuildContext context, int index) {
                    final WeddingCustom custom = results[index];
                    return CustomCard(
                      custom: custom,
                      learned: state.isLearned(custom.id),
                      bookmarked: state.isBookmarked(custom.id),
                      onTap: () => openCustomDetail(context, custom.id),
                      onToggleBookmark: () => state.toggleBookmark(custom.id),
                    );
                  },
                ),
        ),
      ],
    );
  }
}
