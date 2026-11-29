# Android/mobile plan

**Plan, not built:** the Android app (M8) is postponed by the project owner (2026-11-25); there is no `android/` project and no `capacitor.config` yet, and the `@capacitor/*` packages are installed but unused. The plan: the web app runs with Capacitor in an Android WebView. No second UI project; no Android store publication in v1.

## Ergonomics

Smartphone: table preferred; world/automaton/debugger as separate tabs or clearly switchable views. A tablet in landscape prefers world + editor side by side. Pinch/pan with deliberate gesture handling. Test layouts for the on-screen keyboard, safe areas, status/navigation bar, portrait/landscape. The 20×20 grid must stay readable via zoom.

## Emulator acceptance

- Install and start the app
- Edit a world, create a Mealy automaton, run it and debug it step by step
- Create a level without login, debug an additional test world
- Save a project, stop and restart the app; data persists
- Test JSON import/export (Storage Access Framework / Capacitor File API, according to the actual decision)
- Offline test, change orientation, Android Back, and app background/resume

Check the minimum SDK/JDK/Gradle/Capacitor versions at installation time; do not copy them blindly from historical guides. Document emulator results with the AVD/image version. Never commit a keystore to Git.
