# Upstream

![A container ship going upstream](store/banner.png)

A watchface for the Pebble Time 2, written with Alloy. The timeline on the left shows what is coming towards you: daylight, events, changes in the weather and the next alarm of the watch. It also shows the time, the date, the current weather, your steps, and an event panel shortly before an event begins. It comes in four designs and turns dark from sunset to sunrise. It speaks ten languages: English, German, French, Spanish, Italian, Dutch, Portuguese, Polish, Swedish and Finnish.

![Time and forecast](screenshots/emery_1.png) ![Event panel](screenshots/emery_2.png) ![Night view](screenshots/emery_4.png)

## Build

    pebble build
    pebble install --emulator emery

- `src/embeddedjs/config.js`: every size, color and default
- `config.html`: the settings page
- `tools/make-typefaces.py`, `tools/make-weather-icons.py`: write the files in `src/embeddedjs/assets`
- `tools/release.sh [list of private terms]`: release build and check for private data
- `store`: texts for the Pebble appstore

## Release

Raise `version` in `package.json` and push to `main`. The Build workflow builds the `.pbw` and checks it. To publish, start the Publish workflow by hand under Actions. The new version is live in the [Pebble appstore](https://apps.repebble.com/4214dbed079146b9aedd141b) at once. The workflow stops if the version is already published.

After the upload, the workflow posts the release notes on Mastodon, unless you untick the box. This needs the secret `MASTODON_TOKEN` (an access token with the single scope `write:statuses`).

## Fonts

The typefaces "Classic" and "Round" are pixel renderings of [Archivo](https://github.com/Omnibus-Type/Archivo) and [Nunito](https://github.com/googlefonts/nunito), both under the SIL Open Font License 1.1 (see `licenses`). The typeface "Block" and all icons were made for this project.

## Support

If you like Upstream, you can support me, preferably on Ko-fi.

[![Support me on Ko-fi](.github/ko-fi.svg)](https://ko-fi.com/noticca)

[Buy Me a Coffee](https://buymeacoffee.com/noticca) works too.

## News

New versions are announced on Mastodon: [mastodon.social/@noticca](https://mastodon.social/@noticca)

## License

Copyright (C) 2026 noticca. Upstream is free software under the [GNU General Public License, version 3](LICENSE) and comes without any warranty. The two typefaces named above stay under their own license.
