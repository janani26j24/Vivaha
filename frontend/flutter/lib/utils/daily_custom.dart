import '../data/customs_data.dart';
import '../models/custom.dart';

/// Picks the same custom for everyone on a given calendar day.
WeddingCustom customOfTheDay(DateTime date) {
  final DateTime startOfYear = DateTime.utc(date.year, 1, 1);
  final DateTime day = DateTime.utc(date.year, date.month, date.day);
  final int dayOfYear = day.difference(startOfYear).inDays;
  final int index = (date.year * 366 + dayOfYear) % kCustoms.length;
  return kCustoms[index];
}
