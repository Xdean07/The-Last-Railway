# The Last Railway: release notes

## v0.9.6

A new stop, and more of Mara.

- **Fenwick (new scene):** after the Listening Post, the train stops by itself at Fenwick, the stop before Linden.
  On the other line stands the 19:42 as it was: lit, full, rain on the glass. Somebody on it asked to be woken at
  Fenwick. Then the train leaves for Linden, with someone asleep at the third table.
- **Linden:** if Eli woke her, the nurse remembers it later, as a dream.
- **Mara:** three new conversations (about Grandpa, how long she has been here, and Fenwick). At Ashfield, the
  waiting-room wall is covered in tally marks, and Mara can be asked about them.
- **Art:** at Fenwick, rainy glass and puddles, and Eli's own empty coach seen cold beside the full one. Plus the
  North Yard sidings and lamp.
- **Fixed:** the prompt for an object on a moving train drifted ahead of it.
- **Length:** the estimate is about 44 minutes for a plain play and 53 for a curious one (scripted test runs at reading pace). A first play realistically
  takes 50 to 60 minutes.
- **Windows:** this build has not been run on Windows yet.

## v0.9.5

More to find, and a faster renderer.

- **The Cold Mile:** after the second train passes, Eli tells Mara over the radio what he saw: his own carriage, lit,
  with someone asleep in his seat. In the snow where it went by, a curious player can find a page from a sketchbook.
- **The North Yard:** climb the water tower and look down the line. Far past the yard there is one lamp lit, and
  someone waiting under it. Eli remembers it later, on the last ride.
- **The empty cab:** the driver's log stops at 20:16, and his cap is still wet from the rain at Graybridge.
- **Art:**
  - a timber canopy valance at the stations;
  - a plank crossing in the yard;
  - wind-rippled snow and cleaner snow roofs;
  - the Concourse signs hang between the columns, and its floor reflects like wet marble;
  - things left behind on the Concourse floor;
  - calmer ground on the last ride.
- **Faster:** the lighting does the same work for less. In testing, the busiest scenes render up to 40% faster, and they
  look the same.
- **Tested:** two unbroken scripted runs from P01 to the title, with 0 page errors. One is a plain run; the other takes
  every optional item. Estimated play length is about 41 minutes for a plain play, and more for a curious one.
- **Windows:** this build has not been run on Windows yet.

## v0.9.4

The last ride and the arrival carry more of the story, and the world got three art passes.

- **The remembered landscape (F01):** the train slows to walking pace twice, and the view holds while it drifts past.
  - At Mara's bus stop, her daughter's drawing comes alive: Mara in her green coat, Nell in yellow, and an enormous sun
    although it is raining.
  - The figure waiting under every lamp along the line is finally seen properly. It is Grandpa on the platform at
    Linden years ago, with his own lamp, holding six-year-old Eli's hand. He brought it so Eli would see him first.
- **Linden is full of people:** a mother and daughter meeting the next train, a couple who hug and go home, and the
  guard who rode from Graybridge and let Eli sleep. Two of them have something to say.
- **Talk to Mara:** six optional conversations from the Cold Mile to the Concourse, each opened by something that has
  happened.
- **Feel:** walking eases in and out instead of starting and stopping dead, and a passing remark gives way when a
  choice opens.
- **Art:**
  - organic seams where landscapes meet;
  - snow that creeps onto the rails in patches;
  - a moodier Graybridge and Linden, with a subtler canopy;
  - a character rim light, and a calmer Concourse floor;
  - Ashfield's ground and canopy;
  - the tunnel wall cut down so the train stays visible;
  - the memory fragments stand on worn pieces of real places.
- **Lighting:**
  - Light now spills and bounces into the scene instead of sitting on it as a disc. Pools have a hot core and a long,
    soft tail, and bounce light carries their colour onto walls, floors and people.
  - Characters cast soft shadows.
  - Haze gathers around light sources.
  - Moonlight lies over the snow.
  - Doorways shape the light that falls out of them.
- **Places:**
  - Graybridge's street has a taxi rank, a shelter and passers-by.
  - Ashfield sits in a dusk light, with worn footpaths through rough meadow.
  - The Concourse greets you with an avenue of brass lamps.
  - The North Yard has sodium lamps, a water tower and drifted snow.
- **Fixed:** the parting at Mara's train no longer throws dark shadows over her carriage.
- **Tested:** two unbroken scripted runs from P01 to the title, with 0 page errors. One is a plain run; the other takes
  every optional item and all six Mara conversations. Estimated play length is about 40 minutes for a plain play and
  about 43 for a curious one.
- **Performance note:** the new lighting costs more GPU time. In the software renderer used for testing, frames take
  about 70% longer. The game has not yet been timed on real Windows hardware.
- **Windows:** this build has not been run on Windows yet.

## v0.9.3

There's more to find now, all of it optional. A curious first play adds about four minutes.

- **Prologue:** talk to the other passengers in coach A: a nurse off a long shift, an old man stuck on 14 across, a
  student drawing the carriage, and a sleeper going the whole way to Linden.
- **The Empty Carriage:** each empty seat holds one thing its passenger had, and what Eli makes of it depends on whether
  they spoke.
- **Ashfield:**
  - a payphone where Grandpa's number is "not yet connected";
  - a dry umbrella;
  - a notice about a lost minute;
  - the clock.
- **Linden:** the same passengers wait on the platform, awake. Each says one thing a little too close to Eli's night.
- **Fixed:** the station name signs are no longer cut by pillars or the canopy edge.
- **Tested:** the full scripted run, with every optional item, reaches the title unbroken.

## v0.9.2

Played from start to finish in one unbroken run (P01 to the title after the credits) by the scripted chain test, with no
breaks, no page errors and no stuck walks.

- **Fixed:** the Cold Mile's cold kept draining Eli's warmth through the later chapters on a continuous run. On the
  Concourse it could carry him back aboard after Mara had left.
- **Fixed:** after the listening post, Mara now takes over the driving desk, as the objective says.
- **Fixed:** Graybridge's crowd murmur no longer follows Eli into the liminal railway.
- **Fixed:** the heater hum is now heard only aboard.
- **Fixed:** the Empty Carriage's small finds no longer stay clickable in later chapters.

## v0.9.1

- **Fixed:** playing straight through from the last tunnel into the arrival at Linden left the train running forever.
  This only happened on a continuous run. Starting from a chapter or checkpoint was not affected.
- **Fixed:** in The Cold Mile, the yard's concrete pad sat behind the depot and showed as a dark slab. It is now in
  front of the depot door.
- **Changed:** Eli now always leaves the train warm at the start of the yard search.
- **Changed:** the Concourse floor has marble inlay bands and compass medallions.

## v0.9.0 (milestone)

Every chapter, P01 to R03, is in and playable end to end, with the ending, credits and return to the title. Each act
passes its scripted play-through in headless Chrome. The Windows zip is built, but it **has not been run on Windows
yet**. Next come a continuous full-length run, a performance report, a real Windows check and polish. Then v1.0.

## v1.0 (planned)

> Draft written ahead of release. Before tagging, the lead confirms the "Known limitations" list against the final
> build and the hardware it was actually tested on.

**The Last Railway** is a quiet, story-driven, top-down pixel-art adventure. Eli takes the evening train to visit
Grandpa, and the journey doesn't go quite the way the timetable says. There is
no combat and no way to fail. Take your time.

### What's in it

- **Seven chapters:** a complete story, from the first platform to the last stop.
- **A train to call home:** a lovingly detailed coach to walk around, with a cab, stations and yards along the line.
- **Small, hands-on puzzles:** power, signals, routes and repairs, each solved with what's in front of you. Optional
  hints help if you get stuck.
- **Atmospheric lighting:** dynamic lights, rain, fog and lamplight from a custom WebGL2 renderer that lights the
  pixel art from height and normal data.
- **Original sound:** music, ambience and sound effects synthesised live, with no recordings.
- **Saves:** automatic checkpoints, **Continue** from the title screen, and replay of any chapter you've reached.
- **Keyboard and gamepad:** both are supported, and on-screen prompts switch to match the device you're using.
- **Fully offline:** no accounts, no telemetry, no network access.

### Accessibility and comfort

- **Text size:** four steps (Small, Normal, Large, Huge) for captions, menus and prompts.
- **Captions:** every line of dialogue is captioned. Auto-advance is optional, so you can read at your own pace.
- **Hold to skip:** you can skip any directed scene by holding the interact button.
- **Hints:** optional, progressive hints, offered when you seem stuck or on request with H or Select.
- **Reduce flashing:** tones down glow and bright flashes.
- **Camera shake:** can be turned off.
- **Volume:** separate sliders for master, music, effects and ambience.
- **Graphics quality:** Low, Normal or High, for older or integrated GPUs.
- **Fullscreen or windowed:** switch with F11 or Alt+Enter, or from Settings.
- **Rebindable controls:** remap any action's keys or gamepad buttons under Controls > Rebind controls. Conflicts
  swap, and you can reset to the defaults.

### Known limitations

- **SmartScreen warning:** the Windows executable is **not code-signed**, so Windows SmartScreen may warn on first
  launch. Choose **More info** and then **Run anyway**. Hashes of the zip and the exe are in `SHA256SUMS.txt`.
- **Not yet tested on real Windows hardware:** the Windows build has been built and checked on Linux, and its desktop
  shell has been run under Linux. Treat Windows as untested until this note is updated.
- **Windows only:** the desktop build is Windows 10 and 11, 64-bit only. The browser build is tested in
  Chromium-based browsers only.
- **Gamepads:** standard-mapping (XInput-style) gamepads are expected. Other controllers may have different button
  labels.
- **English only.**
- **WebGL2 required:** very old GPUs or drivers without WebGL2 support can't run the game.

### Where your saves are

`%APPDATA%\The Last Railway\saves\`. Deleting this folder while the game is closed resets your progress and settings.
