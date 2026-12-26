/// Filter value that matches every region.
const String kAllRegions = 'All regions';

/// Filter value that matches every category.
const String kAllCategories = 'All categories';

/// World regions used to group wedding customs.
const List<String> kRegions = <String>[
  'South Asia',
  'East Asia',
  'Middle East & Central Asia',
  'Europe',
  'Africa',
  'Americas',
  'Pacific',
];

/// Themes used to group wedding customs.
const List<String> kCategories = <String>[
  'Pre-wedding',
  'Ceremony ritual',
  'Attire & symbols',
  'Feast & celebration',
  'Gifts & blessings',
  'Modern & interfaith',
];

/// A single wedding custom or tradition.
class WeddingCustom {
  const WeddingCustom({
    required this.id,
    required this.title,
    required this.region,
    required this.culture,
    required this.category,
    required this.summary,
    required this.meaning,
    required this.howItIsPracticed,
    required this.etiquette,
    required this.relatedIds,
  });

  final String id;
  final String title;
  final String region;
  final String culture;
  final String category;
  final String summary;
  final String meaning;
  final List<String> howItIsPracticed;
  final List<String> etiquette;
  final List<String> relatedIds;
}
