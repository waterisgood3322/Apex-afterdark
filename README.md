# Apex / Afterdark

**A playable, self-hosted 3D street racer.** Apex / Afterdark pairs a six-race story campaign with an eight-slot online grid and a tuneable garage. All three tracks, cars, UI, and synthesized audio are original. No assets from Need for Speed or Forza are included.

## Public multiplayer

Deploy one copy of this game at an **HTTPS address**; every player opens that same address. The room creator does not run a server on their own computer. See **[PUBLIC-SERVER.md](PUBLIC-SERVER.md)** for the deployment checklist, Render configuration, and local test steps.

1. Open **Multiplayer → Create Room** in the public game. Rooms are unlisted by default. Enable **List this room on the server** only if anyone using the server should be able to find it.
2. Share **Copy Invite Link** (opens the correct server and fills in the code), or share **Copy Code** plus the server address. For a code, open that server’s **Multiplayer** screen and select **Join by Code**.
3. Friends choose **Ready Up**. The room creator selects **Start Race**. Rooms, codes, and optional public listings are per server and last only until restart or expiry.

The standalone HTML edition has a **Public server address** field and can open links or route codes to that server. Solo play stays offline. It does not include a hosted account or service.

### Lobby options

Choose from three tracks, **1–8 laps**, **0–7 AI opponents**, six AI paces, optional car contact, and optional **stock performance parts**. Stock rules normalize tires, turbo, gearing, brake bias, and the rear differential, but still allow different chassis, visual parts, and transmissions. Human drivers have priority: bots fill unused spaces up to eight total. A solo driver can start a room with bots off. After the heat, the host can reopen the lobby for a rematch. A WebGL-capable browser is needed by each driver.

## Driving and campaign

| Input | Action |
| --- | --- |
| W / ↑ | Throttle |
| S / ↓ | Brake; keep holding from near standstill to reverse |
| A / D or ← / → | Steer |
| Space | Rear handbrake; tap into a turn to initiate a drift |
| Q / E | Shift down / up in manual mode |
| R | Recover below 68 km/h, at a cost in track position |
| C | Cycle close chase, high chase, and hood cameras |
| F | Toggle fullscreen when supported by the browser |
| Esc | Race menu (solo pauses; online continues) |

Standard-mapped gamepads use left-stick steering, RT/LT for throttle/brake, A for handbrake, LB/RB to shift, X for camera, and Y for recovery. Touch controls appear on touch-oriented devices. For precise driving, use a keyboard or standard gamepad. A browser may reserve Esc for exiting fullscreen.

Brake early while the car is straight. The front and rear tires share grip between acceleration, braking, and cornering; mashing the throttle mid-corner in a tuned rear-wheel-drive car can make the rear step out. Wide slip angles and shoulders cost grip. The handbrake can help rotate the car, but prolonged use loses momentum. Start with a practice session from the story screen to learn a circuit before racing the grid.

**Story:** First Contact starts with a podium target. Later chapters tighten the target to second, then require wins on narrower, more technical tracks against faster opponents. First clears pay credits and unlock the next chapter. Credit rewards may be spent on the Vector S4 and Cinder GT. Replay unlocked events to improve your best time. The garage lets you change body and accent paint, livery, wheels, and rear wing, plus tire compound, turbo, final drive, brake bias, and automatic/manual shifting.

### Drifting

Open **Story Mode → Solo Practice** to test slides without traffic. On a wide bend, start around **65–90 km/h** in the Kestrel R. Turn in and briefly tap **Space** (gamepad **A**, touch **HB**). When the rear steps out, steer against the slide and feed in throttle. Ease off if the nose keeps rotating; straighten the car to bank the combo. Leaving the roadway, spinning, recovering or hitting another car cancels pending points. A new slide in the short **Link Window** keeps the chain alive, and longer chains and linked direction changes raise the multiplier up to **×3**.

Choose **Garage → Performance → Rear Differential → Drift LSD** if you want the rear to stay loose longer under power. Street is the default; it can still drift. Tire smoke and skid marks show the rear sliding. Drift points are a separate score, not a currency or a replacement for race position. Online points are computed by the server. Update the server and browser client together by replacing the multiplayer package and restarting it.

## Project files and checks

- `server.mjs` — Node HTTP server, room lifecycle, countdowns, input handling, server-side physics and finish order, event streams.
- `public/sim.mjs` — shared fixed-step physics, chassis, tracks, and AI.
- `public/render.mjs` — procedural WebGL tracks, vehicle meshes, and cameras.
- `public/app.mjs`, `public/audio.mjs`, `public/index.html`, `public/style.css` — game client, synthesized engine/tire audio, and interface.
- `npm test` — checks drift behavior and server drift snapshots, physics, AI finishability across all six chapters, scene geometry, client wiring against a browser stub, and two-client room and race state. The automated tests do not exercise a real browser or GPU. On macOS/Linux the integration test uses a local Unix socket; on Windows it uses loopback TCP. To also send two drivers through a complete network heat, use `APEX_FULL_RACE=1 npm test` (POSIX shell; roughly a minute). Automated drivers verify that all campaigns can be cleared; human difficulty and browser performance depend on input device and hardware.
