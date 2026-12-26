# The museum in a headset

`Headset.tsx` asks the browser once whether an immersive session is possible. Only then does a button appear, in the bar and under More. `rig.ts` runs the session, `aim.ts` holds the sums (tested in `tests/unit/stone-ui-xr.test.ts`), `card.ts` draws the slab that tells about a work.

## Why three.js's own XR is off

`WebGLRenderer.xr` replaces the camera of every `render` call while it presents, whatever the target. The engine renders far more than the view: reflections, the moat's mirror, the lamp's shadow, and the lens (contact shading, bloom, exposure). Each would need a guard. So `rig.ts` owns the `XRSession` itself: its own `XRWebGLLayer`, its own frames, one ordinary camera and one render target for each eye. The target borrows the headset's framebuffer (`setRenderTargetFramebuffer`) and is cut to that eye's half by viewport and scissor.

## Hooks in the engine

| Where | What | Used for |
| --- | --- | --- |
| `Post.run(…, still, to)` | draws the finished picture into `to` instead of the canvas | one eye's half |
| `Post.lens` | strength of vignette and grain, 0 in a headset | an eye's picture is off centre, and grain differs between the eyes |
| `Post.fade`, `Post.snap` | black for a moment, then the right brightness at once | every move is made in the dark |
| `Engine.eyes` | the cameras and targets to draw; also stops `resize` and `pace` | |
| `Engine.rig` | called instead of `visitor.update` | the head moves the camera, not the keys |
| `Engine.expo` | how far the eye has opened | rays, arc and slab divide by it to keep their brightness |
| `Engine.hold(true)`, `Engine.frame(dt)` | the page's own frames stop, the headset's drive | |

Layer 1 (`OWN_LAYER`) holds what only the visitor sees: hands, slab and the other visitors' lights. Cube reflections, which are kept, do not see it.

## Moving

- Stick forward: an arc; let go to stand where the ring is. The ring shows only where `walkable()` allows.
- Stick sideways: 30 degrees, about one's own head.
- Trigger on a work: its slab. Trigger on the slab, or the same work again: away.
- Trigger on the floor: go there. This is how hands without a stick move.
- Steps taken at home count too. A head put through a wall sees almost nothing.

Demonstrations play in the Workshop as usual. Games, the market and the guest book are pages, and wait until the headset is off.

## What has been tried

Meta's emulator (IWER 2.6, a Quest 3) in Chrome: entering, both eyes' pictures, the arc, a teleport, a turn, a work's slab, leaving, and walking on with the size, vignette and brightness as before. The emulator draws into the page's own framebuffer. A headset hands over one of its own, and that borrowing (`lend` in `rig.ts`) has not run. Drawing the two eyes into two ordinary render targets, and going back, has. Nobody has worn it. Not known: the frame rate on a real headset (every frame draws the scene and the lens twice, at the resolution chosen from the picture quality), comfort, hand tracking on a device, and whether a laptop with two graphics cards keeps its picture when `makeXRCompatible()` moves it to the other one. If it does not, the page says so and offers to open again.
