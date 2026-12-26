import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'services/app_state.dart';
import 'services/progress_store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final SharedPreferences preferences = await SharedPreferences.getInstance();
  final AppState state = AppState(
    store: SharedPreferencesStore(preferences),
  );
  await state.load();
  runApp(VivahaApp(state: state));
}
