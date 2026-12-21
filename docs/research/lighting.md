# The Last Railway · Light that belongs to the room

**First shot to try** — Hold a carriage lamp beside a seat. A warm stripe should catch the top of the seat, disappear behind its back and leave a dim amber trace on the opposite woodwork. Eli should interrupt the stripe as he walks through it. The bulb can glow. The floor should still look like floor.

Research for the Art developer, based on [the shaders](https://github.com/Xdean07/The-Last-Railway/blob/adff12c/src/render/shaders.js) and [renderer](https://github.com/Xdean07/The-Last-Railway/blob/adff12c/src/render/renderer.js). These are source observations and experiments to run. No frame captures or GPU timings were taken. Values below are starting points.

## 1. Lighting references from earlier projects

The owner cleared these examples for discussion. The notes describe inspected implementations. The snippets below adapt the ideas for Railway. No private paths or build links are needed.

| Project | What gave the effect its character | What to carry over |
| --- | --- | --- |
| Vesperhold | Opposing height samples produce a relief normal. Water and shallows weight the half-vector highlight differently. Fog recedes as local luminance rises. | Author the lip of a carriage step and the bevel on a rail. A small bright plane turning into shade makes the lamp direction legible. |
| Lampwake | A lighthouse cone illuminates suspended mist and rain. Wet ground, shallows and foam give the same beam different responses. | Let one beam direction drive the platform, streaks and rain. Keep the air faint enough to see the wet stone through it. |
| The Lantern Hour | Low torches cast long furniture shadows through a height field. The reflector has a hot centre, a soft shoulder and faint rings against very dark ambient. | Use reflector detail only inside a handheld beam. Preserve the table or seat silhouette crossing it. Rings on station lamps would reinforce the complaint. |
| Dead Air | Separate short, extended and stepped shadow treatments. A caster can block light while retaining the shading of the surface it occupies. | Separate the decision to cast from the decision to shade. A post can cut a shaft without needing a dark painted outline. |
| Stillhour | Height marching casts directional shadows. The low setting doubles the stride and halves the step count to preserve reach. Material, tone and ambient occlusion are separate. | Keep shadow reach stable when lowering quality. Spend samples on nearby edges first. Railway already marches a fixed segment. |
| Beneath Silverpelt | A light-space depth comparison averaged over a 3×3 footprint softens sun shadows. Normal orientation and spatial noise control snow coverage. | Borrow the idea of surface-dependent variation. Nine complete height marches per light would be too expensive here. |
| Emberfall | A warm cubic hero light, squared local falloff and an exponential flare have distinct jobs. Scene colour is multiplied by illumination before the final tint and vignette. | Use different curves for visibility, practical lights and short flashes. Preserve the colour of dark cloth under a lamp. |
| Physics Maze | A radial shader uses smooth transitions and an outer mask around a small, clearly bounded object. | Keep the bright envelope tight around the lamp filament or a signal lens. The glow can identify the source without defining its reach. |
| A Wake of Stars | Elliptical power falloffs build a broad sky tint, narrower horizon bands and tiny high-value lamp pixels at different scales. | Put the broad cool fill in the environment, the middle scale on lit planes and the hottest few pixels in emission. |
| Signal Breaker | Cached gradient sprites drop most of their opacity close to the source. A separate screen gradient frames the action. | Reuse a compact halo for indicators. Avoid projecting the same sprite onto a whole carriage. |
| Logic Forge | A local radial wash follows the core, with colour and strength tied to its state. A second warm highlight is offset above the centre. | Offset the hot lens from the spill. Animate intensity at the fixture, leaving the environment exposure stable. |
| Undertide | Additive lamp glows pulse with staggered phase. A vertical ellipse distinguishes an activated exit. | A small phase offset can separate failing practicals. Keep safety lights steady. |
| Shiftlight | Nested additive circles concentrate energy toward the centre. | Useful at the scale of a distant signal where a couple of pixels carry the entire cue. |
| Brasswing | A coloured additive centre fades to black over a banded sky. | Keep a crisp source silhouette over a low-frequency backdrop. |
| Noctilume | A compact additive gradient contrasts with a level-tinted background. | Reserve the brightest colour contrast for the route the player should notice. |

These are the projects where I could identify a transferable lighting treatment. I would not infer normal maps, bounce or volumetrics from a painted highlight alone.

### Three small reusable patterns

Emberfall's local fill, A Wake of Stars' elliptical gradient and Physics Maze's exterior glow, translated to GLSL ES 3.00. Use the first for a short-range fill, the second for a source in its own local coordinates and the third to protect a bright lens from its own halo. Keep the halo within a few pixels of the lens. None replaces visibility.

```glsl
float localFill(float d, float reach) {
    float t = clamp(1.0 - d / max(reach, 0.001), 0.0, 1.0);
    return t * t;
}
float sourceGlow(vec2 offset, vec2 radii, float exponent) {
    float r = length(offset / max(radii, vec2(0.001)));
    return pow(max(1.0 - r, 0.0), exponent);
}
// r is distance divided by outer glow radius. inner is in [0, 1).
float lensHalo(float r, float inner) {
    float outside = smoothstep(inner - 0.02, inner + 0.03, r);
    float fade = 1.0 - smoothstep(inner, 1.0, r);
    return outside * fade * fade;
}
```

## 2. Ranked experiments for the 480×270 deferred renderer

### 1 · Separate air from surfaces first — small

In `LIGHT_FS`, `P` reconstructs a receiver from height. `Q` samples the air at a proxy height. Both paths use the same `atten` and cone. Unlike the diffuse term, haze has no normal response. In `COMP_FS`, with `m = clamp(u_fog*f, 0, 0.85)`, the two haze contributions sum to **H × (1 + 0.3m)**. At zero fog, all of H survives. At maximum fog the factor is 1.255. A bright circular veil can therefore cover even black fabric when light haze is enabled. This is a hypothesis to isolate, not proof that every scene has haze enabled.

Freeze the camera, weather time and grade. Toggle `q.haze` off, then compare direct light alone with bloom independently off. Inspect `o_h`, `o_l`, emission and the composite. If the disc remains in `o_l`, go straight to step 2. If it appears only with bloom, jump to step 5.

Replace both fog/haze lines as a pair. Reuse the existing world-stable noise. Keep the baseline at zero for clear interiors. If a dusty carriage needs visible air, give it an explicit small density independent of outdoor fog.

```glsl
float m = clamp(u_fog * f, 0.0, 0.85);
float density = smoothstep(0.0, 0.40, m);
c = mix(c, u_fogCol, m) + H * density;
```

This adds no texture fetches. Where density is guaranteed zero for the whole frame, bypass haze on the CPU so the second shadow ray also goes away. Rain already samples `u_light` in `FX_FS`. Verify the rain reads before adding a separate atmospheric pass.

### 2 · Decouple reach from the bright core — small

The existing squared quartic window reaches zero smoothly. Its denominator ties the half-intensity scale to radius. Increasing reach also enlarges the bright patch. At 25%, 50%, 75% and 90% of reach the current weights are about 0.652, 0.285, 0.082 and 0.015, before facing, shadow and exposure. The `a > 0.002` cutoff is near the tail. Start with the broad shoulder.

Keep `u_lr` as the culling and fade limit. Set a separate core in world pixels per fixture. Match intensity at a real receiver, accounting for lamp height. A high lamp can go almost dark if calibrated at distance zero.

```glsl
float practical(float d, float reach, float core) {
    float x = clamp(d / max(reach, 0.001), 0.0, 1.0);
    float w = 1.0 - x*x*x*x;
    float k = d / max(core, 1.0);
    return w*w / (1.0 + k*k);
}
```

Try core = 0.20 × the **initial** reach, then hold core fixed while changing reach. At half reach this gives 0.121 before intensity matching. For a lamp 12 px above a table, compare the old and new weights at d = 12 and scale intensity by old/new there. Keep the same quad bounds. This costs a uniform and arithmetic with no extra rays.

For a window, use a local tangent and inward direction to give the pool a width and a tapered end. Multiply direct attenuation by this mask before the shadow threshold. Keep the original radius large enough to contain it. For a hanging lamp use a shade or a ceiling blocker. Avoid stretching every light in screen space.

```glsl
// inward is a unit vector in ground coordinates. rel = P.xy - u_lp.xy.
float along = dot(rel, inward);
float across = abs(dot(rel, vec2(-inward.y, inward.x)));
float width = halfWidth + 0.12 * max(along, 0.0);
float aperture = smoothstep(-1.0, 2.0, along)
               * (1.0 - smoothstep(width - 1.0, width + 2.0, across));
```

Use the corresponding `Q.xy` for air. Retain `shadowRay` so a moving character can cut the shaft. Attach the basis to the carriage so the pattern travels with it.

### 3 · Make geometry interrupt the pool — small to medium

Inspect the decoded `g.ba` normals, `g.r × 128` heights and material IDs at native scale. A uniform upward normal on every floor pixel guarantees radial symmetry under an omni light. Try a one-pixel bevel on a bench, two distinct rail faces, a matte coat and one broken wet stripe. Use existing normal channels. Paint or precompute relief at asset creation, avoiding four height fetches per light and false normals across sprite outlines.

Check the occlusion buffer first if a lamp shines through a wall. Its top and opening interval are separate from the visible height. Preserve the opening test. The current under-30 px caster rule fades shadows between 4 and 30 px from the receiver sample. A low fixed partition may need longer reach than a moving foot. Test a per-caster class before globally lengthening shadows. Preserve the actor bias and compare both walking directions for detached feet.

Wet IDs 3 and 7 already have a vertical streak and a second emission reflection below height 14. Keep both off the seat and roof. Break a uniform stripe with authored puddle coverage before increasing specular power. The current composite multiplies specular by albedo too. A separate specular target is a later option only if dark metal stays unreadable after these tests.

### 4 · Add one restrained bounce cue — medium

The sky/ground mix supplies ambient fill. It cannot tell which wall just caught a warm beam. For the first trial, place one short diffuse proxy a few pixels inside the lit side of a wood panel. Inherit the parent intensity and a muted wood tint. Start at 4–8% of key intensity, with reach about one third of the key. Gate it on the parent reaching that panel and on the compartment being visible. Disable it when the lamp goes out.

Reuse the bounded light draw and existing cone pointing back into the compartment. Use `localFill`, diffuse only, no specular, haze or secondary bounce. Keep occlusion for proxies near doorways. An unshadowed proxy is safe only when confined to an isolated surface or compartment. Compare both sides of the closed door. A warm leak on the dark side fails the test. This is authored indirect fill, not a global illumination solver.

Start with one proxy for the hero fixture. The renderer pads each quad upward by 70 px, so even a radius-24 proxy can cover 48 × 118 = 5,664 fragments before clipping. Skip offscreen parents and remove proxies first on low quality. Check rain response because the FX pass reads the accumulated light buffer.

### 5 · Keep the grade from flattening the result — small

`tone()` follows exposure and the two bloom levels. Before saturation and contrast, input 1 maps to about 0.80, 2 to 0.91 and 4 to 0.97. If the whole table sits on that shoulder, moving the lamp barely changes its value. Keep the filament there and pull the tabletop down. Bloom is added after the base exposure multiplication, so isolate bloom gain separately. Check neutral cloth for clipping after gain, lift and contrast. Restore vignette last.

## Acceptance pass

| Frozen shot | Move one thing | Pass condition |
| --- | --- | --- |
| Carriage lamp and seat | Walk Eli between them | The seat edge and coat react differently. Contact shade stays attached. The far side keeps a weak fill. |
| Graybridge at night | Cross the edge of a wet platform and pan slowly | Reflections stop at dry stone. No halo tracks the camera or crawls across the roof. |
| Doorway with a bright window | Open and close the door | The opening transmits a shaped shaft. Closing it removes direct spill and inappropriate bounce. |
| Listening Post | Switch off one practical | Its nearby tint disappears with it. The remaining signal stays readable without a global exposure jump. |

Capture baseline, haze-only change, shaped direct, then bounce at identical exposure. Compare at 1× and nearest-neighbour enlargement. A useful blind check is to hide the bulb and ask where the light originates.

At 480×270 a full pass covers 129,600 pixels before overdraw. Record visible light count, total clipped quad area, shadow steps and median/p95 frame time over the same warmed-up camera path. Use asynchronous GPU timer queries where available, rejecting disjoint samples. Otherwise label frame timings as whole-frame measurements. Compare low and high quality. Keep the no-extra-pass changes first. If the extra proxy costs too much, retain the bevels, aperture and air correction.
