# Join our Minecraft servers

A small page that helps players join our four private, invite-only Minecraft servers:
**https://pages.bernting.se/minecraft/**

`index.html` is Swedish (the default) and `en.html` is English. Change both.
The servers use a whitelist, so the admin has to add each player.

Plain HTML, CSS and JavaScript, no build step. To look at it locally, run
`python3 -m http.server` here. Pushing to `main` publishes it.

The download button fetches the mods in `mods.json` straight from Modrinth,
checks them and zips them in the browser. No mods are stored here. The three
Modrinth App packs (`Foxtrot-Create-26.3.mrpack`, `Foxtrot-26.4.1.mrpack`, and
`Foxtrot-Survival-26.4.1.mrpack`) are stored directly as downloads.

The 3D islands are in `scene.js`. `vendor/three.js` holds only the parts of
[three.js](https://threejs.org) r188 that `scene.js` imports, bundled with esbuild.
The font is Jersey 15 (OFL). Without WebGL, a drawn picture is shown instead.

When the Create server changes version, replace the `.mrpack` file, update
`mods.json`, and change the version number in both HTML files.
