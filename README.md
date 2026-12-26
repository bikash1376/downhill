# Golden Descent

A 3D downhill mountain bike race that runs in the browser. Three.js, custom physics, ten riders, one mountain.

    npm install
    npm run dev      # http://localhost:5180
    npm run build    # output in dist/game, served at https://useiota.space/game

| Action | Keyboard | Phone |
| --- | --- | --- |
| Pedal | W / Up | automatic |
| Steer | A D / Left Right | drag on the left side |
| Brake | S / Down | brake button |
| Nitro | Shift | bolt button |
| Jump | hold and release Space | arrow button |
| Backflip | Space in the air, hold for doubles and triples | same button, or tap Flip |
| Tricks | J K L I | |
| Hit a rival / throw a bottle | F | tap Hit / the bottle |
| Camera, reset, pause | C, R, Esc | pause button |

After changing `src/track.js` or `src/util.js`, run `node tools/bake.mjs`.

Textures, sky and rocks: Poly Haven (CC0). Trees generated with ez-tree (MIT).
