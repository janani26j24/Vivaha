import 'package:flutter_test/flutter_test.dart';
import 'package:vivaha/data/customs_data.dart';
import 'package:vivaha/models/custom.dart';
import 'package:vivaha/utils/daily_custom.dart';

void main() {
  test('same day gives the same custom', () {
    expect(
      customOfTheDay(DateTime(2026, 6, 1, 8)).id,
      customOfTheDay(DateTime(2026, 6, 1, 22)).id,
    );
  });

  test('every day of a year maps to a valid custom', () {
    for (int month = 1; month <= 12; month++) {
      final int daysInMonth = DateTime(2026, month + 1, 0).day;
      for (int day = 1; day <= daysInMonth; day++) {
        final WeddingCustom custom = customOfTheDay(DateTime(2026, month, day));
        expect(kCustomsById.containsKey(custom.id), isTrue);
      }
    }
  });

  test('different days cover a range of customs', () {
    final Set<String> ids = <String>{};
    for (int day = 1; day <= 31; day++) {
      ids.add(customOfTheDay(DateTime(2026, 1, day)).id);
    }
    expect(ids.length, greaterThan(1));
  });
}
