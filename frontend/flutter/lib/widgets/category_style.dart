import 'package:flutter/material.dart';

/// Visual style for a custom's category, readable in light and dark mode.
class CategoryStyle {
  const CategoryStyle({
    required this.icon,
    required this.background,
    required this.foreground,
  });

  final IconData icon;
  final Color background;
  final Color foreground;
}

CategoryStyle categoryStyle(String category) {
  switch (category) {
    case 'Pre-wedding':
      return const CategoryStyle(
        icon: Icons.event,
        background: Color(0xFFFFF0D9),
        foreground: Color(0xFF7A4A00),
      );
    case 'Ceremony ritual':
      return const CategoryStyle(
        icon: Icons.celebration,
        background: Color(0xFFFCE4EC),
        foreground: Color(0xFF8E1B45),
      );
    case 'Attire & symbols':
      return const CategoryStyle(
        icon: Icons.auto_awesome,
        background: Color(0xFFEDE7F6),
        foreground: Color(0xFF4A2C8F),
      );
    case 'Feast & celebration':
      return const CategoryStyle(
        icon: Icons.restaurant,
        background: Color(0xFFFFEBE5),
        foreground: Color(0xFF9A3412),
      );
    case 'Gifts & blessings':
      return const CategoryStyle(
        icon: Icons.card_giftcard,
        background: Color(0xFFE0F2F1),
        foreground: Color(0xFF0F5D57),
      );
    default:
      return const CategoryStyle(
        icon: Icons.favorite,
        background: Color(0xFFE3F2FD),
        foreground: Color(0xFF1D4E89),
      );
  }
}
