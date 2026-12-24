# What stone taught us, as rules for every metal room

Read this before the first shape. Each rule cost stone hours because it came late. A room is finished only when its own card (last section) is filled in.

## Speed is built in, room by room

1. **Time each room on the small Radeon the day it is first whole**, in the browser, beside an empty scene. Never all rooms at the end. Until the card is free, count: triangles in view, draws, runs of the shader per point, looks into pictures per point.
2. **Aim: the whole frame in 33 ms on the small Radeon at Medium, the room's own share at most 20 ms**, in the worst view, not the usual one. Measure standing, turning and walking apart, each with a settled picture and enough pictures; one run may differ from the next by several ms, so compare by turns.
3. **Small faces are the hidden cost.** A face smaller than a few points makes the chip shade the same point several times (stone: 3.4 to 4.2 times). Two or three lists of faces by distance from the first day; chiselled detail under 1 cm belongs in the relief picture.
4. **Whatever depends only on the place is worked out once and stored**, never asked at every point: stains, soot, wear, large changes of colour, where rain or sun can reach. The shader keeps only fine grain and mirroring.
5. **One material a point.** Mix a second one only where it shows, decided by place.
6. **Mirrors:** drawn only when the mirroring surface itself is seen, asked by its own outline and not by a box round it; what a mirror shows may use the coarser lists. Say for each room what is a real mirror, what a stored panorama.
7. **What a wall hides is not drawn.** Every room knows from which places it can be seen. For this to be invisible the joints must be closed (below).
8. **Few programs.** Every new kind of material costs a stall at its first drawing. Share programs between rooms, build them behind the loading page, draw once with something really visible.
9. **Weight:** at most 35 MB before a room's door opens, the finest step follows while one walks. Never shown unfinished.
10. Speed is never bought with quality: no smaller picture, no blending of pictures, no simpler works near by. Measure for a cure: invisible to the naked eye.

## Shapes that do not show faults

11. **No corner of one face in the middle of another face's edge.** The chip leaves single points of light there. Both sides of a joint are divided at the same places.
12. **No needle faces** (long and a millimetre high): wrong colours. Cut into the fullest triangles.
13. **Neighbouring parts overlap out of sight by at least 5 cm**, or share their corners exactly. Two walls ending at the same height show the sky between them from below.
14. **No two faces in one plane**: they flicker. 5 mm at least.
15. Faces look the right way, checked by rays from many places at eye height, also steeply up and down.
16. The same hash goes through design, bake, landing and release. Check it.

## Light

17. **Light is judged in the finest stored sheet, on a real graphics card**, by day, evening and night. Machines without a card may get the coarser sheet and hide hard steps.
18. No hard rectangles: neighbours on the light map are 4 points apart and smoothed over seams.
19. Nothing sinks into black: the darkest tenth of a normal view stays readable; a hidden dark corner gets a lamp with a body, with a small shadow under the bowl. By night the ground is not dimmed.
20. Each work reads by itself: light from the side, its own lamp if the room does not give enough, warm colour of the lamp kept per work.
21. A strong evening sun must not burn pale works white.

## Look

22. Hyper realistic: every surface has a maker's trace (hammer, wax thread, file, wheel, rivet), wear where hands and feet go, soot over flames. Never the same piece twice side by side.
23. Each room has its own metal, ground colour and shape, to be named from across the room. One cool light against the warm lamps.
24. Inlay is let in: sharp edge, own reflection, runs through, never a pattern laid over a strip by chance.
25. A plain wall is a fault, and so is ornament everywhere: rest, then richness.
26. Never cartoonish: no outlines round every arch, no even gold, no copy of stone's rooms.

## Looking and proving

27. Open every picture at full size and in crops at 1.5 m. Say what is wrong before what is right. A green test is no picture.
28. Every test has one broken case that must turn it red. An empty picture is red.
29. One picture at a time on small machines; wait for each.
30. Say what was measured, what was reckoned and what was only seen.

## The room's card (`card.md`, one for each room)

Metal, ground, shape, the maker's trace. Works on each stand and from where they are first seen. Triangles near, middle, far, per view. Draws, materials, looks per point. Megabytes before the door and after. Mirrors: real or stored. Places it can be seen from. `room-check.mjs`: result. Joints, needles, same plane: counted. Darkest tenth in the usual views. Time on the Radeon: standing, turning, walking, or "not timed yet". Pictures looked at, and the three weakest things left.
