# The two groups of everyday forms

`forms.py` holds the pieces, `groups.py` sets them into the Voice (by the east door along the outer wall, and one large bell on the open floor) and the Body (a bench on the open floor to the right of the old pin, about eleven metres from the door).
`views.py` counts how many triangles each view draws, by the steps the program takes: no view of either room may pass 150,000.

The sign of each group reads: **Modelled for this museum after everyday forms.** None of these pieces is a historic work, none copies one piece, and no label may say otherwise.
Where a real work comes, `KEPT` in `groups.py` names the place and the work; until its file is there, a modelled piece stands in it.

## What was looked at

Only pictures under an open licence, looked at for the form and used nowhere else. Sizes without a source are ours.

| Piece | Picture or page |
|---|---|
| Temple bells: broad shoulder, drawn-in waist, wide lip, ringed crown, chain | [Shri Hanogi Mata Temple](https://commons.wikimedia.org/wiki/File:Dainis_Matisons,_Bell_at_Shri_Hanogi_Mata_Temple.jpg) (Dainis Matisons, CC BY 4.0), [Mathura](https://commons.wikimedia.org/wiki/File:Brass_Temple_Bell_(24275541).jpeg) (Ravi Kumar, CC BY 3.0), [two bells on a chain](https://commons.wikimedia.org/wiki/File:India_Temple_Bells_(3919260841).jpg) (Steve Evans, CC BY 2.0) |
| Cattle bells: beaten sheet, a loop above | [Cowbells of Odisha](https://commons.wikimedia.org/wiki/File:Cowbells_used_by_various_tribes_in_Odisha.jpg) (Nathularog, CC0). Iron sheet washed with copper, made by families of Nirona and Zura in Kutch: [Global InCH](https://globalinch.org/craft/copper-coated-iron-bells-of-gujarat/); the page does not tell their form, the domed tube is ours |
| Dancer's bells, knotted in rows on cords | [Ghungroo](https://commons.wikimedia.org/wiki/File:Ghungroo.jpg) (public domain), [Wikipedia: Ghungroo](https://en.wikipedia.org/wiki/Ghungroo) |
| Large cymbals with a dome in the middle | [Bhutiya Tal](https://commons.wikimedia.org/wiki/File:Bhutiya_Tal.jpg) (Mintu Rajbangsi, CC BY 4.0) |
| Small cymbals on a cord | [Karatala](https://commons.wikimedia.org/wiki/File:Karatala.jpg) (Steve Evans, CC BY 2.0), [Wikipedia: Taal](https://en.wikipedia.org/wiki/Taal_(instrument)) |
| Gongs with a round boss, mallet | The brass gongs of the Mizo have a round projection in the middle, which is struck; the first ones came from Myanmar in sets of three: [Wikipedia: Darkhuang](https://en.wikipedia.org/wiki/Darkhuang). No open picture was found: the deep rim, the sizes, the row of four and the mallet are ours |
| Horn in one bend, its joints under rings | [A tutari player in Mumbai](https://commons.wikimedia.org/wiki/File:Mumbai_wedding_player.jpg) (Meena Kadri, CC BY 2.0), [Kombu](https://commons.wikimedia.org/wiki/File:Kombu_(instrument).jpg) (Sauravkrishnan, CC BY 3.0) |
| Horn in two bends | Two curves joined to an S: [Wikipedia: Ransingha](https://en.wikipedia.org/wiki/Ransingha); [Solvyns, 1799](https://commons.wikimedia.org/wiki/File:Ramsinga.jpg) (public domain) for the mouth and the rings |
| Draw plate, tongs, wire | [Two draw plates](https://commons.wikimedia.org/wiki/File:Draw_plates-two.jpg), [drawing a silver wire](https://commons.wikimedia.org/wiki/File:Wiredrawing.jpg) (Skatebiker, public domain), [Wikipedia: Draw plate](https://en.wikipedia.org/wiki/Draw_plate) |
| Goldsmiths at low benches | [Cuttack, 1873](https://commons.wikimedia.org/wiki/File:Sonars_(goldsmith_caste)_at_work,_Cuttack_-_1873_2.jpg) (public domain). Doming block, punches, stake anvil and hammer are common workshop forms drawn without a picture |
| Bangles: wire, two wires laid together, bands | [A collection of bangles](https://commons.wikimedia.org/wiki/File:(A)_collection_of_bangles.jpg) (hannah simmonds, CC BY 2.0), [Indian bangles, Metropolitan Museum](https://commons.wikimedia.org/wiki/File:Bangle_bracelet_MET_CI66.21.1ab_F.jpg) (CC0). The wooden rods are ours |
| Broad anklet with a clasp of knobs | [Kara, Metropolitan Museum 15.95.1](https://commons.wikimedia.org/wiki/File:Pair_of_Anklets_(Kara)_MET_LC-15_95_1ab.jpg) (CC0) |
| Round anklet closed by two knobs | [Anklet, Honolulu](https://commons.wikimedia.org/wiki/File:Anklet_from_India,_19th_century,_silver_with_gold_wash,_HAA.JPG) (Hiart, CC0), [Anklet, Metropolitan Museum 91.1.1124](https://commons.wikimedia.org/wiki/File:Anklet_MET_LC-91_1_1124_view2.jpg) (CC0) |
| Supple anklet with balls round it | [Anklet, Metropolitan Museum 15.95.25](https://commons.wikimedia.org/wiki/File:Anklet,_One_of_a_Pair_MET_LC-15_95_25.jpg) (CC0) |
| Stiff neck ring (hansli) wound with wire | [Wire necklace, Rajasthan](https://commons.wikimedia.org/wiki/File:Wire_necklace,_Rajasthan,_India,_mid_to_late_20th_century,_silver_-_Fernbank_Museum_of_Natural_History_-_DSC09951.JPG) (Daderot, CC0) |
| Armlet (bazuband) on cords | [Arm ornament, Jaipur, Honolulu](https://commons.wikimedia.org/wiki/File:Arm_ornament,_Jaipur,_Rajasthan,_India,_19th_century,_gold,_rubies_and_emeralds,_Honolulu_Academy_of_Arts.JPG) (Hiart, CC0), [Armlet, Metropolitan Museum](https://commons.wikimedia.org/wiki/File:Armlet_MET_15.95.40,41.jpg) (CC0); the row of nine small plates without stones, and the armlet of three plates in the loop, are ours |
| Heavy neck ring with cut ends; stick for making bangles round; spool, bowl and stool of wood | Common forms, drawn without a picture. The board, the rods, the blocks and the stool are dark wood (`b-wood` in `skins.py`, painted here) |
| Rings for the ear with three small balls; hand bell | Common forms, drawn without a picture |
| The tarnish in the hollows and the bright lip, ring and clapper of the bells | Seen on the bells of the first line; how much is ours |

## Set into the finished rooms

`rooms/add/voice.py` and `rooms/add/body.py` put the groups into the bakes `voice-8fb80bb` and `body-18a7c43`, with the help of `rooms/add/rings.py`. The kept files are `voice-8fb80bb-steps` and `body-18a7c43-steps` in the release `metal-baked`: the same bakes with shape files that change by distance, made by `steps.py` (and `round.py` for the drums of the Voice).

| Place | Work | How it is shown |
|---|---|---|
| voice-east-23 | Hand bell, 0e38f4e9 | stands on a drum, 1.16 m |
| voice-east-24 | Bell with leaves and flowers, India, ia4060290 | hangs by its own ring from the horn; its foot at 1.53 m |
| voice-east-25 | Belt with bells, 1cbc8f99 | lies on a low drum, 0.66 m, seen from above |
| voice-east-26 | Bells for the leg of a camel or horse, Pushkar, 47ce3844 | hangs from the horn; its foot at 1.52 m |
| voice-east-27 | Singing bowl from Nepal, 80f09dd8 | stands on a drum, 0.90 m, a steep lamp shows the pattern inside; no game |
| body-east-29 | Hairpin with a wavy band, c14ac110 | on two pins before a leaf of silver |
| body-east-30 | Hairpin with bosses, 3c3fe3bc | the same |
| body-east-31 | Collar of many rows, cba35793 | the scan is only the front, about half round: a plain column in the second loop carries it on four pins, nothing covers the beads |

The labels of the works come with their archives. The sign stands for all other pieces.
