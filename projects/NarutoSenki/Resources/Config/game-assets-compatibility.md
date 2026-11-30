# Game Assets Compatibility Manifest

This manifest records the resource categories that can be mapped into NarutoSenki-V2.
It intentionally does not vendor extracted third-party Naruto assets.

## Resource categories

- Character UI: char_ui
- Character sprites/animations: assets/Element
- Character audio: assets/Audio
- Skill/attack effects: assets/Element/Bullet and related effect resources
- Ougi audio: assets/Audio/Ougis
- Shared UI resources: assets/UI.plist and assets/UI.pvr.ccz

## Candidate characters identified for compatibility review

- Danzo
- Fuu
- Guren
- Han
- Konohamaru
- Torune
- Yugito

## Integration rule

A character/resource is only added to the APK when the required resource files are
available and their redistribution is authorized. V2's existing character loader
and resource structure remain the runtime integration target.

## Status

- Compatibility manifest: enabled
- External extracted assets: not vendored
- Cloudflare login/multiplayer: unchanged
