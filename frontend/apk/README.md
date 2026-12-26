# apk/

Release builds are copied here after they are generated:

```powershell
flutter build apk --release
Copy-Item build\app\outputs\flutter-apk\app-release.apk apk\vivaha-1.0.0.apk

flutter build appbundle --release
Copy-Item build\app\outputs\bundle\release\app-release.aab apk\vivaha-1.0.0.aab
```

Generated binaries are git-ignored and are never hand-edited or committed.
