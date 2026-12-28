import 'package:flutter/material.dart';

/// Central Material 3 colour setup for light and dark mode.
class AppTheme {
  const AppTheme._();

  /// Deep berry rose, inspired by wedding textiles and mehndi.
  static const Color seed = Color(0xFF9B1B4B);

  static ThemeData light() => _build(Brightness.light);

  static ThemeData dark() => _build(Brightness.dark);

  static ThemeData _build(Brightness brightness) {
    final ColorScheme scheme = ColorScheme.fromSeed(
      seedColor: seed,
      brightness: brightness,
    );
    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
    );
  }
}
