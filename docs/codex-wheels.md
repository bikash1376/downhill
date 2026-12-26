Task: make the bicycles' wheels and pedalling look smooth and real, and make riders cheaper to draw. This is a Three.js 0.188 browser game.
EDIT ONLY src/rider.js. Another agent is editing every other file right now. Do not start servers or browsers, do not install anything, do not use the network.
Context: RiderView.update(b,dt,cam) poses a skinned mesh. b.wheel = wheel angle (rad), b.v = speed m/s (0..34), b.crank = crank angle, b.cad = crank rad/s. Bones B.wf/B.wr are the wheels, axles AF/AR. The game often runs at 30 fps, so at speed a wheel turns more than one spoke gap per frame: spokes strobe, look frozen or spin backwards.
Do:
1. Wheel rotation must read clearly at every speed. Keep true rotation at low speed; as the angle per frame nears half a spoke gap, blend spokes and tread knobs in the fragment shader into a rotational blur (radially correct, brightness-preserving average, with a faint moving streak that always turns forwards). Fade with dithering, not transparency. Tyre outline must stay round and solid. Per-rider uniform for wheel speed; front and rear, all detail levels and first-person view.
2. The disc rotor and hub should follow the same rule.
3. Pedals and feet: no snapping between pedalling and coasting, feet stay on the pedals, knees and hips move smoothly. The limb solve must not pop near full extension.
4. Cut per-frame allocations in update() (M(), V(), clone()) by reusing scratch objects, without changing the resulting pose.
Constraints: geometry is baked to public/rider.bin from this file. Prefer shader and pose changes that need no re-bake; if you change geometry or vertex attributes say so clearly at the end. Keep every export and the RiderView interface. No new files. Same dense code style. Verify with node --check src/rider.js.
Finish with a short summary: what changed, uniforms added, whether a re-bake is needed, anything you could not verify.
