import 'package:flutter_test/flutter_test.dart';
import 'package:vivaha/data/customs_data.dart';
import 'package:vivaha/models/custom.dart';

void main() {
  group('bundled customs', () {
    test('ids are unique', () {
      final Set<String> ids = kCustoms.map((WeddingCustom c) => c.id).toSet();
      expect(ids.length, kCustoms.length);
    });

    test('there are at least 30 customs', () {
      expect(kCustoms.length, greaterThanOrEqualTo(30));
    });

    test('every custom uses a known region and category', () {
      for (final WeddingCustom c in kCustoms) {
        expect(kRegions, contains(c.region), reason: '${c.id} has unknown region ${c.region}');
        expect(kCategories, contains(c.category), reason: '${c.id} has unknown category ${c.category}');
      }
    });

    test('every region has at least three customs', () {
      for (final String region in kRegions) {
        final int count = kCustoms.where((WeddingCustom c) => c.region == region).length;
        expect(count, greaterThanOrEqualTo(3), reason: '$region has only $count customs');
      }
    });

    test('every category has at least one custom', () {
      for (final String category in kCategories) {
        expect(
          kCustoms.any((WeddingCustom c) => c.category == category),
          isTrue,
          reason: category,
        );
      }
    });

    test('related ids point at real customs and never at the custom itself', () {
      for (final WeddingCustom c in kCustoms) {
        for (final String relatedId in c.relatedIds) {
          expect(customById(relatedId), isNotNull, reason: '${c.id} links to unknown $relatedId');
          expect(relatedId == c.id, isFalse, reason: '${c.id} links to itself');
        }
      }
    });

    test('all lesson text is filled in', () {
      for (final WeddingCustom c in kCustoms) {
        expect(c.title.trim(), isNotEmpty, reason: c.id);
        expect(c.summary.trim(), isNotEmpty, reason: c.id);
        expect(c.meaning.trim(), isNotEmpty, reason: c.id);
        expect(c.howItIsPracticed.length, greaterThanOrEqualTo(2), reason: c.id);
        expect(c.etiquette.length, greaterThanOrEqualTo(2), reason: c.id);
        for (final String step in c.howItIsPracticed) {
          expect(step.trim(), isNotEmpty, reason: c.id);
        }
        for (final String tip in c.etiquette) {
          expect(tip.trim(), isNotEmpty, reason: c.id);
        }
      }
    });
  });
}
