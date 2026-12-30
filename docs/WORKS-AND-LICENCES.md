# Works and licences

The museum shows works, nearly all scanned from the real object. Two open licences are used: **CC0 1.0** and **CC BY 4.0**. Every licence was read on the
model's own record before the file was taken. Four statues of the Statens Museum for Kunst in Copenhagen carry no licence: the
museum's record, which also offers the 3D files, marks them as
[public domain](https://creativecommons.org/publicdomain/mark/1.0/). One work, the cryostat in The Hold, is shown by permission of its owner; it is not under an open licence and is not
offered for download.

What the museum shows stands in [`collection.json`](../museum/src/metal/world/collection.json), each work with its credit, its link and its licence.
The list of the design, with sizes and what is not known, is [`works.json`](../outbox/9/design/works.json); [`works.md`](../outbox/9/design/works.md) is an older readable list of the first 165 works. The credit as shown
beside a work stands in the `sources.md` of its room.

## How many

Counted from `collection.json` by `node docs/tools/works.mjs`. Enlargements are no works and are not counted. Four works are
computer models and no scans, such as the tulwar of the Iron Bell; their labels say so.

<!-- works:count -->

| Room | Works | CC0 1.0 | CC BY 4.0 | Public domain | By permission | Sacred |
|---|---:|---:|---:|---:|---:|---:|
| Copper Bell | 14 | 10 | 4 | 0 | 0 | 1 |
| Bronze Bell | 35 | 22 | 13 | 0 | 0 | 14 |
| Brass Bell | 14 | 9 | 5 | 0 | 0 | 1 |
| Thread Bell | 15 | 5 | 10 | 0 | 0 | 3 |
| Iron Bell | 14 | 8 | 6 | 0 | 0 | 0 |
| Bidri Bell | 12 | 11 | 1 | 0 | 0 | 1 |
| Silver Bell | 23 | 22 | 1 | 0 | 0 | 0 |
| Gold Bell | 11 | 5 | 6 | 0 | 0 | 0 |
| Round | 12 | 6 | 3 | 3 | 0 | 2 |
| The Hold | 81 | 18 | 62 | 0 | 1 | 14 |
| Lip | 26 | 16 | 9 | 1 | 0 | 4 |
| Fire | 8 | 6 | 2 | 0 | 0 | 0 |
| House | 48 | 26 | 22 | 0 | 0 | 8 |
| Market | 107 | 17 | 90 | 0 | 0 | 2 |
| Field | 51 | 27 | 24 | 0 | 0 | 0 |
| Voice | 48 | 13 | 35 | 0 | 0 | 14 |
| Body | 60 | 26 | 34 | 0 | 0 | 0 |
| Sky | 31 | 22 | 9 | 0 | 0 | 0 |
| Lamp | 49 | 31 | 18 | 0 | 0 | 33 |
| The Dancer, crown | 12 | 12 | 0 | 0 | 0 | 6 |
| **All** | **671** | **312** | **354** | **4** | **1** | **103** |

<!-- /works:count -->

Six of them were made by nature and not by hand: ore, native metal and meteorites.

## What CC BY 4.0 asks for

Name the author, link the licence, say what was changed. These are the works under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

<!-- works:by -->

| Where | Work | Author of the scan | Holder, number |
|---|---|---|---|
| Copper Bell | [Jagiellonian Globe, with a clock inside](https://sketchfab.com/3d-models/55a10e6015af4447a66f34b272d4bf1a) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, MUJ-798-I |
| Copper Bell | [Two small vases with flying cranes](https://sketchfab.com/3d-models/46a7d32cb6a646f6a780a2c585773608) | Virtual Museums of Małopolska | Manggha Museum of Japanese Art and Technology, MSITJM1142/1-2 |
| Copper Bell | [Mess tin of a soldier](https://sketchfab.com/3d-models/defb702ea131448eb18d8434ad89ab83) | Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 523 |
| Brass Bell | [Celestial globe of Marcin Bylica](https://sketchfab.com/3d-models/e78b31c82b33448792e3ec2ff78d394e) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, MUJ-1572-I. Marcin Bylica, gift, 1494 |
| Brass Bell | [Signal trumpet](https://sketchfab.com/3d-models/bf101cece57745799de0a5af62d1a9de) | Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 2019 |
| Brass Bell | [Spectroscope](https://sketchfab.com/3d-models/0005df571e71437991594d0affec9c2b) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 16987; 2110/V. Transferred from the Institute of Physics, Jagiellonian University, 1994 |
| Brass Bell | [Magnetic theodolite](https://sketchfab.com/3d-models/f9f8bec9b937489ea9d1c64c485b3470) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 16668; 1964/V. Transferred from the Astronomical Observatory, Jagiellonian University |
| Thread Bell | [Openwork throne with a sun and the sign Om](https://sketchfab.com/3d-models/8aed09780cf840de8ba7634b2f7174f7) | Världskulturmuseerna | Världskulturmuseet, Gothenburg, 1989.04.0030 |
| Thread Bell | [Gold weight in the form of two sandals](https://figshare.arts.ac.uk/articles/media/Pitt_Rivers_Museum_1987_33_1_Copper_alloy_weight_for_weighing_gold_in_the_shape_of_a_pair_of_sandals/25020770) | Louisa Minkin, Thomas Allison | Pitt Rivers Museum, Oxford, 1987.33.1 |
| Thread Bell | [Gold weight in the form of a stool](https://figshare.arts.ac.uk/articles/media/Pitt_Rivers_Museum_Object_number1987_33_19_Copper_alloy_weight_for_weighing_gold_in_the_shape_of_a_stool/25021121) | Louisa Minkin, Thomas Allison | Pitt Rivers Museum, Oxford, 1987.33.19 |
| Iron Bell | [Sword guard with a plum tree](https://sketchfab.com/3d-models/05ba93c652524bd3a31d57306e84835b) | Museum für Kunst und Gewerbe Hamburg | Museum für Kunst und Gewerbe Hamburg, 1885.1057 |
| Iron Bell | [Iron for clothes, with a rooster](https://zenodo.org/records/17749998) | Miladinov, Peter, Kamburov, Cyril | Specialized Museum of Carving and Iconography, Tryavna, Bulgaria (Raykova House) |
| Gold Bell | [Crown from the tomb Cheonmachong](https://sketchfab.com/3d-models/d9b3c2ddf8464605a8dd9e9b0f2b5f3e) | KOREA HERITAGE SERVICE [KHS] | Gyeongju National Museum |
| Gold Bell | [Chain of Alexandra](https://sketchfab.com/3d-models/c0ee4ef32ba044d893f96214712221f1) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, MUJ-1295-A. Gift, 1460 |
| Gold Bell | [Gold coin of Emperor Valentinian I](https://zenodo.org/records/20371912) | Baker, May, Cizmeli Ogun, Zeynep, Aslan, Sinem | Erimtan Archaeology and Arts Museum, Env No. 1 |
| Gold Bell | [Snuff box with painted pictures](https://sketchfab.com/3d-models/3864c01474c24d2cbb5ad5e62fe37677) | Cleveland Museum of Art | Cleveland Museum of Art, 1958.125. Gift of Mrs. Edward B. Greene |
| Gold Bell | [Badge of a navigator](https://sketchfab.com/3d-models/f694a5ea765c44dca8bdbd60cd0d803e) | Virtual Museums of Małopolska | Polish Aviation Museum, MLP V000443 |
| Gold Bell | [Rector's ring of the university in Kraków](https://sketchfab.com/3d-models/12ae155953274f87b905054120722d24) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, MUJ-1294-A |
| Lamp | [Gau, an amulet box](https://sketchfab.com/3d-models/a1bda431e4e741f7a87ad75ec8ecc6fd) | Dakota Muniesa, Museo de Zaragoza | Museo de Zaragoza |
| Lamp | [Hanging lamp with a tree](https://sketchfab.com/3d-models/fcf2c29732344185be88e08dfff0a3cc) | Princeton University Art Museum | Princeton University Art Museum, 1995-187 |
| Lamp | [Lamp carried by a soldier](https://sketchfab.com/3d-models/eaf19353cd904f28851d10a481ebbfb4) | Princeton University Art Museum | Princeton University Art Museum, 2003-29 |
| Lamp | [Lamp with a rim of petals](https://sketchfab.com/3d-models/988a93d085f34f2eae98b97968dfccc5) | NirmAtR | Owner not named |
| Lamp | [Oil lamp with a picture plate](https://sketchfab.com/3d-models/a4525afe88d54fa2a2609d0161c9065c) | Perspectiv | Owner not named |
| Lamp | [Lamp shrine with Ganesha](https://sketchfab.com/3d-models/c1036dba53e04db18d3406a825d958e2) | Perspectiv | Owner not named |
| Lamp | [Devi](https://sketchfab.com/3d-models/c32f146cbeee475c9b8239a864f080ef) | anhdung19792019 | Owner not named |
| Lamp | [Shiva and Parvati](https://sketchfab.com/3d-models/7d4b9b9b0cf646c69b79f6b697067014) | Premananda | Owner not named |
| Lamp | [Chenrezig](https://sketchfab.com/3d-models/dd7ed6c26728404d89f8f9a44eee6b0f) | episch3096 | Owner not named |
| Lamp | [Guru Rinpoche](https://sketchfab.com/3d-models/d329a9419c9047679762b032d00e0ec3) | episch3096 | Owner not named |
| Lamp | [Manjushri with the sword](https://sketchfab.com/3d-models/c697cf99fd7a4d779991c3c12915fa4d) | episch3096 | Owner not named |
| Lamp | [Bhairava](https://sketchfab.com/3d-models/967d3399cbe1492e998a6e6bb4f1467d) | robert.jackisch | National Museum of Nepal, Kathmandu |
| House | [Silver teapot from Kargil](https://sketchfab.com/3d-models/4216d52b3b004472a2ee7ceeb04b7eee) | Kargil Museum | Kargil Museum |
| House | [Hand lamp from a shipwreck](https://sketchfab.com/3d-models/991c65a148c34c8183a84fecc2c9f99b) | Portland Museum | Portland Museum, EOA:2022.155.01 |
| House | [Candle mould](https://sketchfab.com/3d-models/79558351e3474fcabf5681d9ebadfeb0) | Storiel | Storiel, Bangor |
| House | [Etruscan jug](https://zenodo.org/records/18948352) | The Hunt Museum | The Hunt Museum, Limerick, HCA 679 |
| House | [Copper kettle with a lid](https://zenodo.org/records/17669269) | Peter Miladinov, Cyril Kamburov | Specialized Museum of Carving and Iconography, Tryavna (Raykova House) |
| House | [Davy lamp for miners](https://sketchfab.com/3d-models/f9d8dcff422946ba80c7789d2045a69c) | Ruqin Hu, 3dnederlandsmijnmuseum | Nederlands Mijnmuseum, Heerlen |
| House | [Iron pot from a shipwreck](https://sketchfab.com/3d-models/228ad23724b04e92b141a8f569e366aa) | Museum Batavialand | Dutch National Maritime Archaeological Depot, Museum Batavialand, SO1-1509 |
| House | [Roman wine strainer](https://zenodo.org/records/18946892) | The Hunt Museum | The Hunt Museum, Limerick, HCA 678 |
| House | [Pewter jug from a lost channel](https://sketchfab.com/3d-models/30ac56b56aea41488574a55a43776d4f) | Museum Batavialand | Dutch National Maritime Archaeological Depot, Museum Batavialand, Z1941-VIII4 |
| House | [Pewter flagon from a shipwreck](https://sketchfab.com/3d-models/bd536f7c23664ef288c44ea5173b92d6) | Museum Batavialand | Dutch National Maritime Archaeological Depot, Museum Batavialand, AZ87IV-2 |
| House | [Frog lamp for miners](https://sketchfab.com/3d-models/dc37e9528d7e49229d37e4a57b4e16e6) | Anna Bashuk, 3dnederlandsmijnmuseum | Nederlands Mijnmuseum, Heerlen |
| Voice | [Bell like half a ball](https://sketchfab.com/3d-models/84c1d0285e974953bb5f7c7bdf07b447) | Harvard Art Museums | Harvard Art Museums, 1924.75.A |
| Lamp | [Krishna as a child, dancing](https://sketchfab.com/3d-models/002635095eb14f929d74333806ab47d2) | Giravolt | Museu Etnològic i de Cultures del Món, Barcelona (loan of the Folch collection), MEB CF 4668 |
| Voice | [Bell with an inscription](https://sketchfab.com/3d-models/21a87af89c6f47b8b77fb4db3e3b1312) | Museu Nacional Arqueològic de Tarragona (optimised by M. Mercè Grau Salvat from a model by Global Digital Heritage) | Museu Nacional Arqueològic de Tarragona, MNAT 2863 |
| Voice | [The Bell of Badoney](https://zenodo.org/records/18946620) | The Hunt Museum | The Hunt Museum, Limerick, HCA 618 |
| Voice | [Four-sided Roman bell](https://zenodo.org/records/18949370) | The Hunt Museum | The Hunt Museum, Limerick, HCA 622 |
| Voice | [Bell of 1491](https://sketchfab.com/3d-models/e266855601374fbe872ca792a65092f2) | Sebastian Manolescu | Bistrița Monastery museum |
| Voice | [Bell from Bray](https://sketchfab.com/3d-models/1c03f9b597b4456db030dbf72401a876) | The Hunt Museum | The Hunt Museum, Limerick, HCA 621 |
| Voice | [The Cashel Bell](https://sketchfab.com/3d-models/b44d77d257ae449ab35be6fd6dfc8e0d) | The Hunt Museum | The Hunt Museum, Limerick, HCA 617 |
| Voice | [Bell from County Westmeath](https://sketchfab.com/3d-models/29e485641a2a405d8574d625ee16d249) | The Hunt Museum | The Hunt Museum, Limerick, HCA 620 |
| Voice | [Bell from County Meath](https://sketchfab.com/3d-models/b2b009d7f3b44d9ea4c03549f03f901e) | The Hunt Museum | The Hunt Museum, Limerick, HCA 619 |
| Voice | [Bell from the cemetery chapel](https://sketchfab.com/3d-models/db1b5faa22d64d968ea465f6dfe31e2e) | Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 870 |
| Voice | [Dōtaku from Nishinotani](https://sketchfab.com/3d-models/88d8a0c15879446c9e064a5e9c2d2906) | 静岡県文化財課 | 静岡県埋蔵文化財センター (Shizuoka Prefectural Center for Archaeology) |
| Voice | [Bell with acanthus leaves](https://zenodo.org/records/18949350) | The Hunt Museum | The Hunt Museum, Limerick, HCA 623 |
| Voice | [Small bell from Constanța](https://sketchfab.com/3d-models/e264b3541c8c458daa503e8775512a39) | Global Digital Heritage and GDH-Afrika | Museum of National History and Archaeology, Constanța, Romania, 45943 |
| Voice | [Bell from Gandersum](https://sketchfab.com/3d-models/f76efbfca5574f38abc0269ec084023d) | Holger Buss | Ostfriesisches Landesmuseum Emden |
| Voice | [Bell of HMS Roebuck](https://sketchfab.com/3d-models/213dd8e3988a4d82bee9b8a8bf1a1b62) | The Watt Institution | The Watt Institution |
| Voice | [Hawk bell from St. Augustine](https://sketchfab.com/3d-models/a27a3c53a6fd4d9ea5b3b2d09a9cbf52) | Florida Public Archaeology Network | City of St. Augustine, FS2019-0872-22 |
| Voice | [Small bell from Nemuro](https://sketchfab.com/3d-models/454ea8be3d084e788ec0295fc636e2b7) | Nemuro City Museum of History and Nature | Nemuro City Museum of History and Nature |
| Voice | [Bell of the steamship Orion](https://sketchfab.com/3d-models/c86d4e782a4240e5af001b0811a946cb) | The Watt Institution | The Watt Institution, 1999.102 |
| Voice | [Bell of the Sepia](https://sketchfab.com/3d-models/48ced6a394ce4387b32e515705bd7426) | Patrick Morrison, Western Australian Museum | Western Australian Museum, SE2720 |
| Voice | [Post horn of a captain](https://sketchfab.com/3d-models/a29553ec5f254c28a927223105c1ea00) | Finnish Postal Museum | Finnish Postal Museum, PM-ES-250 |
| Voice | [Signal whistle from the trenches](https://sketchfab.com/3d-models/3c0f4b92d7ac42c2904de80aa3e96035) | Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 3491 |
| Voice | [Bell of the Masonic](https://sketchfab.com/3d-models/7e2a3e1ec5ae455e8c47d2b46ce6388b) | MSDS Marine and MSDS Heritage | Brightlingsea Museum |
| Voice | [Mouthpiece from a wreck](https://sketchfab.com/3d-models/e4f8a84324164823be882ab9aaaa359b) | Finnish Heritage Agency | Maritime Museum of Finland, H62100:103 |
| Voice | [Bell with a cross](https://zenodo.org/records/18949582) | The Hunt Museum | The Hunt Museum, Limerick, HCA 624 |
| Voice | [Bell of HMS Caesar](https://sketchfab.com/3d-models/e5017ef3340949f9b2cb8ab27dd5d80c) | The Watt Institution | The Watt Institution |
| Fire | [Five crucibles, one inside the other](https://sketchfab.com/3d-models/744eb609e2984139a3357a8e202b0a20) | Museum Batavialand | Dutch National Maritime Archaeological Depot, Museum Batavialand, S.T24I-11 to S.T24I-15. Gift of Hans Eelman |
| Field | [Field smithy](https://sketchfab.com/3d-models/f3d8ee856ce2472296ae13197ad61336) | Regional Digitalisation Lab, MIK, Virtual Museums of Małopolska project | Marcin Mikuła Locksmithing Museum, Świątniki Górne, M-N/52 |
| Iron Bell | [Door lock from a burnt house](https://sketchfab.com/3d-models/1fce28ba5c2e499f920552fa856941d1) | Abigail Gancz | North Carolina Archaeological Collection, Research Laboratories of Archaeology, University of North Carolina at Chapel Hill, 2583a155 |
| Thread Bell | [Gold weight in the form of two crocodiles](https://figshare.arts.ac.uk/articles/media/_b_Pitt_Rivers_Museum_b_b_Object_numbers_b_1987_33_99Copper_alloy_weight_for_weighing_gold_representing_two_crossed_crocodiles/25020983) | Louisa Minkin, Thomas Allison | Pitt Rivers Museum, Oxford, 1987.33.99 |
| Thread Bell | [Gold weight in the form of a knife](https://figshare.arts.ac.uk/articles/media/Pitt_Rivers_Museum_1987_33_5_Copper_alloy_weight_used_for_weighing_gold_in_the_shape_of_a_knife_with_an_animal_s_head_at_the_top_of_the_blade_/25020977) | Louisa Minkin, Thomas Allison | Pitt Rivers Museum, Oxford, 1987.33.5 |
| Thread Bell | [Gold weight in the form of peanuts](https://figshare.arts.ac.uk/articles/media/Pitt_Rivers_Museum_1987_33_35_Copper_alloy_weight_for_weighing_gold_in_the_shape_of_a_two_peanuts_in_shell/25021100) | Louisa Minkin, Thomas Allison | Pitt Rivers Museum, Oxford, 1987.33.35 |
| Sky | [Sundial shaped like a bowl](https://sketchfab.com/3d-models/b7cc6215915443c6a40cf7b4b0c0c86f) | KOREA HERITAGE SERVICE [KHS] | National Palace Museum of Korea, Seoul, Treasure No. 845-1 |
| Field | [Hoe](https://sketchfab.com/3d-models/8e42185b8ba64a28af6a0ad55a14dd60) | Galo Bertran, Burzon*Comenge, Giravolt | Museu Terra, MT6642 |
| Body | [Brooch with a coiled spring](https://zenodo.org/records/18949287) | The Hunt Museum | The Hunt Museum, Limerick, HCA 564 |
| Body | [Brooch with a hinge](https://zenodo.org/records/18949274) | The Hunt Museum | The Hunt Museum, Limerick, HCA 565 |
| Body | [Brooch like a pair of spectacles](https://zenodo.org/records/18949204) | The Hunt Museum | The Hunt Museum, Limerick, HCA 504 |
| Body | [Round ornament from a monastery](https://zenodo.org/records/4560326) | Catherine Anne Cassidy, Skúli Gunnarsson, Alan Miller, Iain Oliver | National Museum of Iceland, 7229 |
| Body | [Armlet with knobs](https://zenodo.org/records/18947577) | The Hunt Museum | The Hunt Museum, Limerick, HCA 441 |
| Body | [Spectacle brooch with a long band](https://zenodo.org/records/18946766) | The Hunt Museum | The Hunt Museum, Limerick |
| Body | [Belt buckle with garnets](https://zenodo.org/records/18946798) | The Hunt Museum | The Hunt Museum, Limerick, DG 042 |
| Body | [Ring with the mask of a satyr](https://zenodo.org/records/18948056) | The Hunt Museum | The Hunt Museum, Limerick, T 038 |
| Body | [Mirror with T, L and V patterns](https://sketchfab.com/3d-models/1ce7763aebbb48ff8e77be6860af7b5d) | Princeton University Art Museum | Princeton University Art Museum, y1965-49. Museum purchase from the C. D. Carter Collection, by subscription |
| Body | [Mirror of the Han dynasty](https://sketchfab.com/3d-models/c72816596b43401e97231e630ff1670c) | Bryn Mawr College | Bryn Mawr College, 82.47.a-c. Gift of Helen Burwell Chapin, Class of 1914, AB 1915 |
| Body | [Torc with two spirals](https://zenodo.org/records/18946607) | The Hunt Museum | The Hunt Museum, Limerick, HCA 449 |
| Brass Bell | [Block for printing cloth](https://sketchfab.com/3d-models/6e008199f3054f9fa4230d8e9a52d70a) | Virtual Museums of Małopolska | Tatra Museum in Zakopane, E/1181/MT. Gift of Stanisław Ignacy Witkiewicz and Wojciech Brzega, 1903 |
| Voice | [Hand-bell from the church of Saint Fillan](https://sketchfab.com/3d-models/11c7bd3d777c4406a63054a529fe89c2) | Open Virtual Worlds | Perth Museum & Art Gallery, PERGM 3/1939 |
| Thread Bell | [Bronze horse](https://sketchfab.com/3d-models/1eb5391a2e024243847caf107b39e5a8) | Global Digital Heritage and GDH-Afrika | Museum of Archaeology, Paleontology, and Science (MAPS) |
| Thread Bell | [Tunjo, a golden offering with a necklace](https://sketchfab.com/3d-models/29da1ea9761d4eaea1a181abe225727d) | The Hunt Museum | The Hunt Museum, Limerick, HCM 310 |
| Thread Bell | [Tunjo, a golden offering with large ears](https://sketchfab.com/3d-models/ea455bf6fc7e49e696dfa01da65d8303) | The Hunt Museum | The Hunt Museum, Limerick, HCM 309 |
| Voice | [Telephone from a mine](https://sketchfab.com/3d-models/04de27224e30463485769211a2c92102) | Theresa Geulen, 3dnederlandsmijnmuseum | Nederlands Mijnmuseum, Heerlen |
| Sky | [Telescope for finding comets](https://sketchfab.com/3d-models/51fbdc98be7c4c968c43bcc6a7526f7f) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 16653; 1949/V |
| Sky | [Folding sundial with a pope's portrait](https://sketchfab.com/3d-models/c8c5919f96fd4b11925e688f6724a8d7) | Germanisches Nationalmuseum | Germanisches Nationalmuseum, Nuremberg, WI7 |
| Sky | [Armillary sphere with a hidden clock](https://sketchfab.com/3d-models/41e23659c75241459eec6477d9e77c93) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 4307; 307/V |
| Sky | [Instrument with two circles](https://sketchfab.com/3d-models/47a8a79e89bc46e3a2c456f328f330d5) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 4065; 65/V |
| Field | [Sword of the Bronze Age](https://sketchfab.com/3d-models/7c0316ffbfd34c2393fbb4e7663e11aa) | The Oakeshott Institute | The Oakeshott Institute, OC078 |
| Field | [Helmet with a beak](https://sketchfab.com/3d-models/47bd6028d3244fa5b698388a9a6dda38) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 24718 |
| Field | [Hatchet of the pioneers, model 1889](https://sketchfab.com/3d-models/1a1dd0efe1cc4a5384f50351b9af5b16) | Sebastian Woźniak, Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 483 |
| Field | [Saw for cutting metal](https://sketchfab.com/3d-models/b30df99f3f5a4e608672da5e2ca7b49f) | Virtual Museums of Małopolska | Marcin Mikuła Locksmithing Museum in Świątniki Górne, M-N/20 |
| Field | [Spur of a rider](https://sketchfab.com/3d-models/e35f1b04326e480fbe3568d64362b4ce) | LWL-Archäologie für Westfalen/Florian Westphal | Gustav-Lübcke-Museum, Hamm |
| Voice | [Iron bell that struck the hours](https://sketchfab.com/3d-models/90e60b55f99c40dda4c9901c950b194e) | KAV-Gymnasium Celle | Stadtkirche St. Marien, Celle |
| Voice | [Tenora, a wind instrument](https://sketchfab.com/3d-models/7d05cf766c42442d95271e07fc8fced7) | Aleix Barberà, Giravolt | Museu de la Mediterrània, 1250 |
| Voice | [Bell of the town crier of Ballarat](https://sketchfab.com/3d-models/a4d46e57929f438bb445a289b97b2330) | City of Ballarat, developed by Digital Heritage Australia | City of Ballarat, Ballarat Town Hall collection |
| Voice | [Bell of the Mary Rose](https://sketchfab.com/3d-models/ad399a15ec484cd18fdbe4f96c65c7d0) | MicroPasts | Mary Rose Museum, Portsmouth, 82A2297 |
| Body | [Mirror after a Chinese model](https://sketchfab.com/3d-models/8c4c382f0a8c4303ba91748bc5a48312) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, University of Michigan, 0000.01.8162 |
| Body | [Strigil, a scraper for the bath](https://sketchfab.com/3d-models/1944d4e20b104626b7e470ce5225b48d) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, University of Michigan, 0000.08.0676 |
| Body | [Iron for waving hair](https://sketchfab.com/3d-models/8fa42b3ae6444ed5925342d7ef718f35) | Giravolt/Fantastic Scan | Museu d’Història de Catalunya, Barcelona, MHC10756-1. Gift of Ramona Vila i Vall |
| Body | [Buckle with a star of eight points](https://sketchfab.com/3d-models/e187aaa009134fb1ad92c633253cc74b) | Virtual Museums of Małopolska | Archaeological Museum in Kraków, KK-9/1045 |
| Body | [Shoe buckle from a sunken ship](https://sketchfab.com/3d-models/3e78238d16aa4ed28c551237e4b492ce) | Museovirasto Museiverket Finnish Heritage Agency | Maritime Museum of Finland, National Museum of Finland, SMM184:2c |
| Body | [Belt fitting like a propeller](https://sketchfab.com/3d-models/46e5588285384d14a50473d09a8548ce) | Virtual Museums of Małopolska | Archaeological Museum in Kraków, MAK/7696 |
| Body | [Small round comb](https://sketchfab.com/3d-models/3b8423c2c1824f1cac09ba563de3db6e) | Satakunta Museum / Satakunnan Museo | Satakunta Museum, Pori |
| Body | [Comb from a sunken ship](https://sketchfab.com/3d-models/75c91dccd4414ba5b321c05ba89f687d) | Museovirasto Museiverket Finnish Heritage Agency | National Museum of Finland, Helsinki, H62100:98 |
| Body | [Etruscan mirror with the twins](https://sketchfab.com/3d-models/62b95f1a1bbb47cc8855d690bfaf3497) | Global Digital Heritage and GDH-Afrika | Museo Civico Archeologico e d’Arte Sacra Palazzo Corboli, Asciano |
| Body | [Gilded plate of a buckle with two birds](https://sketchfab.com/3d-models/7c42c53bc50a4acc998becd3d3e26b12) | Annette G. Øvrelid/Arkeologisk Museum - University of Stavanger | Arkeologisk museum, University of Stavanger, S11313b |
| Body | [Bracelet with stamped rings](https://sketchfab.com/3d-models/6ac15e8707ad4f59a7ce272132962d39) | Satakunta Museum / Satakunnan Museo | Satakunta Museum, Pori |
| Body | [Twisted arm ring of silver](https://sketchfab.com/3d-models/55f80738fa0a4a9d96a7eb9cb5deb867) | Museovirasto Museiverket Finnish Heritage Agency | Finnish Heritage Agency, Helsinki, KM41847:1 |
| Body | [Ribbed collar for the neck](https://sketchfab.com/3d-models/eca69b5af4c44fb0bf968b343efad030) | Annette G. Øvrelid/Arkeologisk Museum - University of Stavanger | Arkeologisk museum, University of Stavanger, S1272 |
| Body | [Loop bracelet from Sussex](https://sketchfab.com/3d-models/5b2d32574a574074a3a4612388fce020) | MicroPasts/The British Museum | The British Museum, London, 1903 6-25.2 |
| Lamp | [Oil lamp with a theatre mask](https://sketchfab.com/3d-models/d98fb929837f4020bc9530197cab47ea) | Aleix Barberà Giné, Giravolt | Museu d'Història de Cambrils |
| Lamp | [Holder for a rushlight](https://sketchfab.com/3d-models/5f677163ba284fc39351dacfd80a311d) | Storiel | Storiel, Bangor |
| Lamp | [Miner's safety lamp with a firestone](https://sketchfab.com/3d-models/cbf81e09fcf34b64b2e744ab9f3affc3) | Anna Bashuk, 3dnederlandsmijnmuseum | Nederlands Mijnmuseum, Heerlen |
| Body | [Case for a travelling toilet set](https://sketchfab.com/3d-models/58a73c02efd742a88d40b3bf510ba25d) | The Hunt Museum | The Hunt Museum, Limerick, DG 014 |
| Body | [Sewing machine with a crank](https://sketchfab.com/3d-models/138bf64670e54bce9fda8e64d2d838ff) | Galo Bertran, Burzon*Comenge, for Giravolt | Museu Terra, L'Espluga de Francolí, MT1272 |
| Body | [Artificial hand of iron](https://sketchfab.com/3d-models/47a48a615ab949c3a87e1f65258f198b) | Skokloster Castle (Skoklosters slott) | Skokloster Castle, Sweden, 12286_SKO |
| Body | [Toilet set for a journey](https://sketchfab.com/3d-models/670c62c810d0495583a23fdae7dbfc56) | Fantastic Scan, for Giravolt | Museu d'Història de Catalunya, Barcelona, MHC10752 |
| Market | [Tetradrachm of Hadrian](https://sketchfab.com/3d-models/c5188bbb6ac040288e8314611ff7b760) | Finnish Heritage Agency | National Museum of Finland, RKHY1862-26:29 |
| Market | [Tetradrachm of Commodus](https://sketchfab.com/3d-models/433e3bac738e426b90b4af6e126afc13) | Finnish Heritage Agency | National Museum of Finland, RKHY1862-26:52 |
| Market | [Tetradrachm of Maximinus Thrax](https://sketchfab.com/3d-models/cbe043d4393d4951a5921f1c33adf437) | Finnish Heritage Agency | National Museum of Finland, RKHY1862-26:97 |
| Market | [Tetradrachm of Trajan Decius](https://sketchfab.com/3d-models/6a4d88e294d14b46851e2a97158e12d7) | Finnish Heritage Agency | National Museum of Finland, RKHY1862-26:130 |
| Market | [Denarius of Julius Caesar](https://sketchfab.com/3d-models/2d650f570cc345309760f466d99c7610) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, 1991.02.0310 |
| Market | [Denarius of Marcus Junius Brutus](https://sketchfab.com/3d-models/c740ee17e951401fb4dcd0264770d0c5) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, 1987.09.0007 |
| Market | [Quinarius of Cato the Younger](https://sketchfab.com/3d-models/eac9af23b54f4773be3e2199c426fb1a) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, 0000.09.4982 |
| Market | [Gold stater of Philip II](https://sketchfab.com/3d-models/046730292d5545c3bed986226c78c243) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, KMA 1981.05.0001 |
| Market | [Silver tetradrachm of Ptolemy I](https://sketchfab.com/3d-models/96fe1a4092ff448fb86813a5aea40c7b) | Kelsey Museum of Archaeology | Kelsey Museum of Archaeology, 1991.02.0299 |
| Market | [Follis of Justin II](https://sketchfab.com/3d-models/4b69df68eb2f455da7eccfad4699a515) | Global Digital Heritage and GDH-Afrika | “Princely Court” National Museum Complex in Târgoviște |
| Market | [Coin of 40 nummi](https://sketchfab.com/3d-models/a4c208f7938248d3a5683290a43d20e7) | Global Digital Heritage and GDH-Afrika | “Princely Court” National Museum Complex in Târgoviște |
| Market | [Half follis of Justin II](https://sketchfab.com/3d-models/f6b149ea2eb84d9f90221aaa5a920289) | Global Digital Heritage and GDH-Afrika | “Princely Court” National Museum Complex in Târgoviște |
| Market | [Denarius of Quintus Titius](https://sketchfab.com/3d-models/fe57fcbfa3454b7c9b13f04352752f91) | Finnish Heritage Agency | National Museum of Finland, RKHY01RR:164 |
| Market | [Denarius of Lucius Lucretius Trio](https://sketchfab.com/3d-models/94f1e2c5e07e49e49d6757b669f721ad) | Finnish Heritage Agency | National Museum of Finland, RKHY01RR:256 |
| Market | [Denarius of Marcus Volteius](https://sketchfab.com/3d-models/b55094470ca34dc7a6e22ef3dc717ea3) | Finnish Heritage Agency | National Museum of Finland, RKHY01RR:243 |
| Market | [Menander in a crested helmet](https://sketchfab.com/3d-models/17b96248294f4a37899a914b587dd224) | Frank McMains | Owner not named, MD_02 |
| Market | [Drachm of Menander, looking right](https://sketchfab.com/3d-models/f004d959bd6740ef8827a1c7df5ab0fa) | Frank McMains | Owner not named, MD_03 |
| Market | [Menander seen from behind](https://sketchfab.com/3d-models/0d5da8b873dc40149fe0282e97eabd43) | Frank McMains | Owner not named, MD_01 |
| Market | [Dark drachm of Menander](https://sketchfab.com/3d-models/d196a969661d451bade7af8d255faa7f) | Frank McMains | Owner not named, MSD251003 |
| Market | [Tetradrachm of Menander I](https://sketchfab.com/3d-models/534baec4a920487f9a93c61df59ddf84) | Frank McMains | Owner not named |
| Market | [Square coin of Lysias](https://sketchfab.com/3d-models/ef7c7bafa1604370a7a567b614e00b20) | Frank McMains | Owner not named, LYHO_01 |
| Market | [Silver drachm of King Antialcidas](https://sketchfab.com/3d-models/1c5d560de6ae44d899888a7d2636570a) | Frank McMains | Owner not named, ASD_05 |
| Market | [Tetradrachm of Kanishka I, black and copper red](https://sketchfab.com/3d-models/f4097b28f0474b1eb5f7c0456214d19e) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Kanishka I with Atsho](https://sketchfab.com/3d-models/f5e16872a29941da9a9dbf720cf2aaa5) | Frank McMains | Owner not named, KBT_01 |
| Market | [Colourful coin of Vima Kadphises](https://sketchfab.com/3d-models/6c7a54bf71a84599bd59f916821ad27f) | Frank McMains | Owner not named, KKTD_01 |
| Market | [Jital with bull and horseman](https://sketchfab.com/3d-models/080bb9dcd9a94a1183185ce18fe8e650) | Frank McMains | Owner not named, MSC_01 |
| Market | [Hermaeus with curled hair](https://sketchfab.com/3d-models/0e03e11453ce40c3b0219f3de0bd2297) | Frank McMains | Owner not named, HTD_06 |
| Market | [Pale tetradrachm of Hermaeus](https://sketchfab.com/3d-models/5c5f8a0fdd0949d99a2792521040dcbf) | Frank McMains | Owner not named, HTD_03 |
| Market | [Zeus on the coin of Hermaeus](https://sketchfab.com/3d-models/8a43b0743f6940979c23d1e41b1e5578) | Frank McMains | Owner not named, HTD_04 |
| Market | [Hermaeus in dark silver](https://sketchfab.com/3d-models/c31b6bb0be914ea887291aaf82198d80) | Frank McMains | Owner not named, HTD_08 |
| Market | [Coin of Hermaeus with a stained back](https://sketchfab.com/3d-models/c4fca687bd73494195cde1830386a19c) | Frank McMains | Owner not named, HTD_07 |
| Market | [Tetradrachm of Hermaeus, almost round](https://sketchfab.com/3d-models/ea3902755ce34874a63f2a104db73d53) | Frank McMains | Owner not named, HTD_02 |
| Market | [Tetradrachm of Hermaeus, taller than wide](https://sketchfab.com/3d-models/ec4c195ba6b04bf1b695ac75e49177a2) | Frank McMains | Owner not named, HTD_05 |
| Market | [Worn tetradrachm of Hermaeus](https://sketchfab.com/3d-models/a0f59b0d9d3242cdbd5edd1a427222c4) | Frank McMains | Owner not named, HTD_01 |
| Market | [Llama of silver](https://sketchfab.com/3d-models/3f748694b47b4fd0a221cd81bea123df) | Sainsbury Centre | Sainsbury Centre, 150 |
| Market | [Coin of Lucius Papius](https://sketchfab.com/3d-models/b56901cbb77e4cb09680a657dc4a7863) | Finnish Heritage Agency | National Museum of Finland, RKHY01RR:233 |
| Market | [Denarius with the name T. CLOVLI](https://sketchfab.com/3d-models/d93269013cab473e9b1fab434e0710ce) | Finnish Heritage Agency | National Museum of Finland, RKHY01RR:94 |
| Market | [Thaler of Overijssel](https://sketchfab.com/3d-models/e764aaf5a74443b1aceae692d69b2062) | Global Digital Heritage and GDH-Afrika | “Princely Court” National Museum Complex in Târgoviște |
| Market | [Key with a ring](https://sketchfab.com/3d-models/5a07dc520e954c2bb3582c399d4e012f) | The Hunt Museum | The Hunt Museum, Limerick, HCA 615 |
| Market | [Silver tetradrachm of Alexander the Great](https://sketchfab.com/3d-models/cd34ca28cbc24ded9f1ad38860b68a0b) | Harvard Museum of the Ancient Near East | Harvard Museum of the Ancient Near East, 1982.2.306 |
| Market | [Solidus of Valens](https://zenodo.org/records/20371912) | Baker, May, Cizmeli Ogun, Zeynep, Aslan, Sinem | Erimtan Archaeology and Arts Museum, Env No.9 |
| Market | [Solidus of Gratian](https://zenodo.org/records/20371912) | Baker, May, Cizmeli Ogun, Zeynep, Aslan, Sinem | Erimtan Archaeology and Arts Museum, Env No.20 |
| Market | [Solidus of Valentinian II](https://zenodo.org/records/20371912) | Baker, May, Cizmeli Ogun, Zeynep, Aslan, Sinem | Erimtan Archaeology and Arts Museum, Env No.21 |
| Market | [Seal of the council of Vila Franca do Campo](https://sketchfab.com/3d-models/3a7146f18c8a415daf376a2ccb1c4f41) | Museu Municipal de Vila Franca do Campo | Museu Municipal de Vila Franca do Campo, MVFC2352 |
| Market | [Arithmometer, a calculating machine](https://sketchfab.com/3d-models/b20242a4d2e7445dbf3e6b03f59d554c) | Regional Digitalisation Lab, Małopolska Institute of Culture in Kraków, Virtual Museums of Małopolska project | Jagiellonian University Museum, Collegium Maius, 17229; 2253/V |
| Field | [Parade shield of King Erik XIV](https://sketchfab.com/3d-models/ef735474305b4d3593c9d47ebd823f13) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 26089 |
| Field | [Helmet of the young Ivan the Terrible](https://sketchfab.com/3d-models/74da2505ff2240a19217150c555a9e82) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 20389 |
| Field | [Double axe from Crete](https://sketchfab.com/3d-models/96015e3fba7f4231992269d7f75d2d5e) | Jennifer Wexler/Fitzwilliam Museum | Fitzwilliam Museum, Cambridge, GR.2a.1901. Given by R. C. Bosanquet, 1901 |
| Field | [Closed helmet with fourteen flutes](https://sketchfab.com/3d-models/030abbcd9cf548968ae5b5204210ab6b) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 20233 |
| Field | [Dagger with a rider on its pommel](https://sketchfab.com/3d-models/c6e478226f4c4338b2a0511ea90153f0) | Germanisches Nationalmuseum | Germanisches Nationalmuseum, Nuremberg, W1744 |
| Field | [Pickaxe with two edges](https://sketchfab.com/3d-models/2ed564450c124992bc738307396f37bb) | The Hunt Museum | The Hunt Museum, Limerick, HCA 699 |
| Field | [Axe head from Egypt](https://sketchfab.com/3d-models/979a4bfd8ba24cbca22e2593f7c74a8c) | The Egypt Centre | The Egypt Centre, Swansea University, W122. Bought by Henry Wellcome, 1907 |
| Field | [Spadroon, a sword for cutting and thrusting](https://sketchfab.com/3d-models/f701fd9c63e84c9295b19845046059d6) | The Oakeshott Institute | The Oakeshott Institute, OC 035 |
| Field | [Smallsword with a silver hilt](https://sketchfab.com/3d-models/4c7b26c836da4de6b71750f2fc030411) | The Oakeshott Institute | The Oakeshott Institute, OC 028 |
| Field | [English hanger in its scabbard](https://sketchfab.com/3d-models/b52dd3d83d44491fadd4261b533a3c4d) | The Oakeshott Institute | The Oakeshott Institute, OC059 |
| Field | [Copper dagger from a cave](https://sketchfab.com/3d-models/2e3160e891ac448b91056eeb6a1826f3) | Virtual Museums of Małopolska | Archaeological Museum in Kraków, MAK/N/85:1. Gift, 1992 |
| Field | [Double axe from Crete](https://sketchfab.com/3d-models/420f3f0eb81a4510a9ee16916c9e8ed7) | Jennifer Wexler, for the Fitzwilliam Museum | Fitzwilliam Museum, Cambridge, GR.20.1901. Bought, 1901; Sir John Hubert Marshall |
| Field | [Japanese helmet with horns](https://sketchfab.com/3d-models/ed68431d6da048b5ba472c1de987e08f) | The Watt Institution | The Watt Institution, Greenock |
| Field | [Iron helmet with a neck guard](https://sketchfab.com/3d-models/773b460c8caf4655a1afe58765d5f3eb) | Aleix Barberà, Giravolt | Museu de Lleida, MLDC 3027 |
| Field | [Winged helmet of a Polish hussar](https://sketchfab.com/3d-models/2a38228eba00455b8024b2da324366d7) | Marcin Solarz, Virtual Museums of Małopolska | Wawel Royal Castle – National Art Collection, ZKWawel 192. Reclaimed, 1924 |
| Sky | [Table clock from Gdańsk](https://sketchfab.com/3d-models/b607847af39f4ef5a99f8f341ba480f4) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 1681; 1401/V |
| Sky | [Pyrometer, to measure how metal expands](https://sketchfab.com/3d-models/526ba97fdc124ccfb8967cbfeca2822e) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 4985; 990/V. Transferred from the Institute of Physics, Jagiellonian University |
| Thread Bell | [Hanging vessel](https://sketchfab.com/3d-models/19882e1bd4fb4c6ebf37ee713d4f9c91) | Historiska | Swedish History Museum (Historiska), SHM 4323 |
| Lip | [Gladiator](https://sketchfab.com/3d-models/ca42e593d8aa4b2894dc2b288f595af5) | Marcin Solarz, Virtual Museums of Małopolska | National Museum in Kraków, MNK II-rz-340 |
| Silver Bell | [Welcome goblet of the tailors’ guild](https://sketchfab.com/3d-models/ae959a020f0a492989f42568186e8581) | Virtual Museums of Małopolska | National Museum in Kraków, MNK ND-782/a-b. Tailor Association, deposit, 1905 |
| Body | [Bracelet from the Balkans, with star and crescent](https://sketchfab.com/3d-models/a962c9c8127f44b0a2cab53c906d6ae9) | Global Digital Heritage and GDH-Afrika | Princely Court National Museum Complex, Târgoviște, 58608_AD |
| Body | [Second bracelet from the Balkans](https://sketchfab.com/3d-models/3cdd8a20791b45b384a8120aea7a969d) | Global Digital Heritage and GDH-Afrika | Princely Court National Museum Complex, Târgoviște, 392_2468 |
| Market | [Counterweight of a great balance](https://sketchfab.com/3d-models/501973340f474d82b456721e4fb7f00d) | Museu Nacional Arqueològic de Tarragona (optimised by M. Mercè Grau Salvat from a model by Global Digital Heritage) | Museu Nacional Arqueològic de Tarragona, MNAT 36999 |
| Market | [Padlock with a secret, for Wawel Cathedral](https://sketchfab.com/3d-models/bd1e90530ce9466eac232534cdaa05f8) | Virtual Museums of Małopolska | Marcin Mikuła Locksmithing Museum in Świątniki Górne, M-K/313. Acquired 2011 |
| Field | [Closed helmet from Augsburg](https://sketchfab.com/3d-models/ef4011ea81fd4720857b110172bff487) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 23376 |
| Field | [Helmet with a crown, of King Gustav Vasa](https://sketchfab.com/3d-models/b9766d88112141369b170070fb973c96) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren), Stockholm, LRK 13843 |
| House | [Hand warmer](https://sketchfab.com/3d-models/81318f954b8945cc969ed7601bbf8ecb) | The Hunt Museum | The Hunt Museum, Limerick, HCM 159 |
| House | [Vase with two handles](https://sketchfab.com/3d-models/00cf0e30ea9340c1807ca37b41daae98) | The Hunt Museum | The Hunt Museum, Limerick, MG 014 |
| House | [Tobacco box from a shipwreck](https://sketchfab.com/3d-models/28bb33a1fad64adb84efc191704371f2) | Ernie de Jonge, Stichting Maritieme Archeologie | Museum Batavialand, Lelystad, OL79-424a |
| Body | [Chain of the rector of the university in Kraków](https://sketchfab.com/3d-models/2b2dbd1a771848cf91ece6c340f77c0a) | Wojciech Szczekan, Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, Kraków, MUJ-829-A. Gift of the Society of Alumni of the University of Dorpat, 1900 |
| Lamp | [Lamp from the house of Szymon Kluger](https://sketchfab.com/3d-models/9f109d603ba441b898e39dac7b350337) | Virtual Museums of Małopolska | Jewish Museum in Oświęcim, MZ-291-O |
| Lamp | [Lock from the house of Szymon Kluger](https://sketchfab.com/3d-models/98a093f614e44cc480070187300a4ab5) | Virtual Museums of Małopolska | Jewish Museum in Oświęcim, MZ-416-O |
| Iron Bell | [Anchor of the USS Monitor](https://sketchfab.com/3d-models/6acb87f879cf4475b9fd3798bf0e3fb0) | NOAA, National Marine Sanctuary Foundation, The Mariners' Museum and Park | Raised by NOAA, shown at The Mariners' Museum and Park, Newport News |
| House | [Water pipe (huqqa)](https://sketchfab.com/3d-models/81407a21dfd443da896fcea1520ff86c) | hadassahphoto | L.A. Mayer Museum for Islamic Art, Jerusalem, M 302-89 |
| Bidri Bell | [Sword guard with a carp](https://sketchfab.com/3d-models/tsuba-mit-karpfen-d43176290cbf4318913c6defa64e1813) | Museum für Kunst und Gewerbe Hamburg | Museum für Kunst und Gewerbe Hamburg, 1892.458B |
| Voice | [Clock with a figure of Apollo](https://sketchfab.com/3d-models/3c15c147eea241f0a4435278be47f5a0) | Marcin Solarz, Virtual Museums of Małopolska | Wawel Royal Castle – National Art Collection, ZKWawel 2621 |
| Fire | [Fire engine for horses](https://sketchfab.com/3d-models/57d0d360d1c042d3a40b27c1778726ab) | Regional Digitisation Lab, Małopolska Institute of Culture in Kraków (visualisation Sebastian Woźniak) | Vistula Ethnographic Park Museum in Wygiełzów and Lipowiec Castle, MNPE/E 2271. Purchase, 1998 |
| Round | [Dotaku, a bell for rites](https://sketchfab.com/3d-models/681f76e1e4af4929ae20723336e94457) | 大阪歴史博物館 Osaka Museum of History | Osaka Museum of History |
| Round | [Bell of a church clock](https://sketchfab.com/3d-models/659d124e115148e7b7605cd1129292c4) | Virtual Museums of Małopolska | Holy Sepulchre Parish in Miechów, on deposit in the Museum of Ziemia Miechowska in Miechów, MZM/D/R/6. Deposit, 2019 |
| Round | [Bacchante](https://sketchfab.com/3d-models/a6fbf51d8c694fb99a67580ad2c138b3) | Virtual Museums of Małopolska | National Museum in Kraków, MNK II-rz-276 |
| Market | [Tin roll from a shipwreck](https://sketchfab.com/3d-models/3ccd4b12349c42eb80fbef578ac700c7) | Museum Batavialand | Museum Batavialand, AM-7-8-3 |
| Market | [Sestertius with the head of Drusus](https://sketchfab.com/3d-models/3c633a57fea545258fad03e27a67137c) | Museu Nacional Arqueològic de Tarragona (optimised by M. Mercè Grau Salvat from a model by Global Digital Heritage) | Museu Nacional Arqueològic de Tarragona, MNAT 180 |
| Lip | [Sundial on a turtle](https://sketchfab.com/3d-models/033684c6222c4f6bb1e9a595c24d29e3) | SBCVL_UCSF | San Francisco Arts Commission, Collection of the City and County of San Francisco, 1907.1. Gift of the National Society of Colonial Dames in California |
| Lip | [Golden ox at rest](https://sketchfab.com/3d-models/7d84c5a0e4d04eba904d49a4c55a978f) | 3Dystopia | Owner not named |
| House | [Betel nut cutter](https://sketchfab.com/3d-models/3b312864b0d74ee49853a8e6a82056fe) | OVROO | Owner not named |
| House | [Lock in the shape of a scorpion](https://zenodo.org/records/10222187) | aniazu | Owner not named |
| Sky | [Armillary sphere](https://sketchfab.com/3d-models/b57c5788aadb426784b30fc9b6d4cd0f) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, Kraków, 4306; 306/V |
| Sky | [Astronomical quintant](https://sketchfab.com/3d-models/4b8e17593bd5457aaa958a85c1e5440d) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, Kraków, 4103; 103/V |
| House | [Guardian lion of a temple](https://sketchfab.com/3d-models/e16e5d2caa7c4d82bc0dcc50e6f592da) | CaptainObvious | Owner not named |
| House | [Temple lion](https://sketchfab.com/3d-models/2f2e5cb55cc947e18050e2574ce7fe57) | Collaboration, Arts, & Technology LAB / CatLAB | University of New Hampshire Museum of Art |
| Bronze Bell | [Four-armed figure with joined hands](https://sketchfab.com/3d-models/dc46884200f542318bc80c1b92fc55e0) | Pixel Wave Designs | Owner not named |
| Bronze Bell | [Ganesha on a lotus](https://sketchfab.com/3d-models/b3c5a0b6c1674e2cbae2d60832d9d4b8) | ashraybista | Owner not named |
| Bronze Bell | [Bodhisattva Manjushri](https://zenodo.org/records/10346408) | D3D-s | Owner not named |
| Bronze Bell | [The child Krishna, the butter thief](https://sketchfab.com/3d-models/9fde8186d8df41aabf8ac5ce5335c94b) | Tyler Jackson | Owner not named |
| Bronze Bell | [Ganesha, lying at ease](https://sketchfab.com/3d-models/8a2c2c1fa1594c929b0b1143863b044e) | Tyler Jackson | Owner not named |
| Bronze Bell | [Ganesha standing with a mouse](https://sketchfab.com/3d-models/f54d3b40dd204472be1d81b6b6590f4d) | Tyler Jackson | Owner not named |
| Bronze Bell | [Kubera](https://sketchfab.com/3d-models/efc5f183764947d98336eeafc737f89e) | Tyler Jackson | Owner not named |
| Bronze Bell | [Padmapani, the lotus bearer](https://sketchfab.com/3d-models/cf5710fa22ee44a191401080c7ac6720) | USF IDEx - Access 3D Lab | University at Buffalo Art Galleries, Cravens Collection |
| Bronze Bell | [Ganesha dancing on one foot](https://sketchfab.com/3d-models/e9b974a63a594b87a0e1ebafe9c0ac65) | lh | Owner not named |
| Bronze Bell | [Woman with a bowl](https://sketchfab.com/3d-models/dbd76b2d7f4a4a61a1426285fcfc55b1) | Collaboration, Arts, & Technology LAB / CatLAB | Owner not named |
| Bronze Bell | [Woman with raised hands](https://sketchfab.com/3d-models/c259433dca824a8ca4039ad5b301754f) | Collaboration, Arts, & Technology LAB / CatLAB | Owner not named |
| Bronze Bell | [Ganesha with six arms](https://sketchfab.com/3d-models/7785f990ff7b48e0b121ecb3df8e157d) | Collaboration, Arts, & Technology LAB / CatLAB | Owner not named |
| Voice | [Prayer bell with a handle](https://sketchfab.com/3d-models/0e38f4e9fecb4dd49f7e4aa00fcc121d) | Frank McMains | Owner not named |
| Voice | [Bell with leaves and flowers](https://archive.org/details/thingiverse-4060290) | Freekhitman | Owner not named |
| Voice | [Singing bowl from Nepal](https://sketchfab.com/3d-models/80f09dd8b3d34005b3625823091978af) | Anna Zuber | Owner not named |
| Body | [Collar of many rows](https://sketchfab.com/3d-models/cba35793f55347b8b32a6778d52cd7e0) | Perspectiv | Owner not named |
| House | [Brass box for jewels and cosmetics](https://sketchfab.com/3d-models/1fc19c7f32f64da9a8c7df61b8f17bf6) | jazgoa | Owner not named |
| House | [Incense burner with a lion](https://sketchfab.com/3d-models/0e9a98a3f7e24ee08d88e08bc174f2d7) | Frank.Postma | Owner not named |
| House | [Tobacco box with the story of Abraham](https://sketchfab.com/3d-models/14a7a1ef181441fcb1832b2bdd6eea64) | Museum Batavialand | Museum Batavialand, Lelystad, OB55II-165 |
| Market | [Square silver coin with punched signs](https://sketchfab.com/3d-models/928b298099a2411a89d4a5946c197b34) | Frank McMains | Owner not named |
| Market | [Round silver coin with three punched signs](https://sketchfab.com/3d-models/9de10f1e17e5432189f265e4ced3115b) | Frank McMains | Owner not named |
| Market | [Silver karshapana with a rayed sun](https://sketchfab.com/3d-models/217c559f70424a648fe775caca9ffd11) | Frank McMains | Owner not named |
| Market | [Silver karshapana with blue crust](https://sketchfab.com/3d-models/f8d2a0e6278646bf9fd929d7437d25f1) | Frank McMains | Owner not named |
| Market | [Silver karshapana, almost square](https://sketchfab.com/3d-models/3a6930213e044f99ad588d15d1510a30) | Frank McMains | Owner not named |
| Market | [Silver karshapana in the shape of a bar](https://sketchfab.com/3d-models/4d45e7544aaa475ca659041d07257092) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Diodotos I](https://sketchfab.com/3d-models/115438f9e80e43d9abc8963953040ef3) | Frank McMains | Owner not named |
| Market | [Drachm of Eukratides I](https://sketchfab.com/3d-models/b571a7de7090452fbf009cbb75587e09) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Eucratides I](https://sketchfab.com/3d-models/960e53553ffc46e9bec2f1fc39885c7b) | Frank McMains | Owner not named |
| Market | [Obol of Eucratides](https://sketchfab.com/3d-models/1f5a0ce9c43d46ba8c501d7169bf6a0f) | Frank McMains | Owner not named |
| Market | [Square coin of King Eucratides](https://sketchfab.com/3d-models/45ba53efa28b4dcea4ce01901b0362bc) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Heliocles I](https://sketchfab.com/3d-models/f0b54bc9234c4b27941df3e9e68e898a) | Frank McMains | Owner not named |
| Market | [Drachm of Antimachos II](https://sketchfab.com/3d-models/c8ff980227e44c18beae7a4a91525c8d) | Frank McMains | Owner not named |
| Market | [Drachm of Menander with helmet](https://sketchfab.com/3d-models/68835cdfa57847b880573a3ffcae54f2) | Frank McMains | Owner not named |
| Market | [Drachm of Menander with spear](https://sketchfab.com/3d-models/a2a132c8d98b493380a38984f01e6045) | Frank McMains | Owner not named |
| Market | [Drachm of Antialcidas](https://sketchfab.com/3d-models/038f133995e940adb5ccf020e6e4a917) | Frank McMains | Owner not named |
| Market | [Coin of king Maues](https://sketchfab.com/3d-models/f1adf4d2f3eb430a9428a5e504124cbd) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Azes](https://sketchfab.com/3d-models/27aa6420ec29419584fbf9663879d0c7) | Frank McMains | Owner not named |
| Market | [Coin of Soter Megas](https://sketchfab.com/3d-models/fd9525a7c83b4e8d93bc57adc8a77f33) | Frank McMains | Owner not named |
| Market | [Square coin of King Antialcidas](https://sketchfab.com/3d-models/9b6d081187094200a8a5b2ebe377e006) | Frank McMains | Owner not named |
| Market | [Drachm of Apollodotus II](https://sketchfab.com/3d-models/8887c793edda4aef872c76b91707de35) | Frank McMains | Owner not named |
| Market | [Drachm of Hermaeus](https://sketchfab.com/3d-models/15355f835a814a0d91147f508cd3bf5f) | Frank McMains | Owner not named |
| Market | [Drachm, perhaps of Strato II](https://sketchfab.com/3d-models/28bed12eb95245aab5e26bea588e1879) | Frank McMains | Owner not named |
| Market | [Drachm of Zoilos II](https://sketchfab.com/3d-models/cd67a534a3f24e8b8c59d18ddfd7dbf9) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Kanishka I with Shiva](https://sketchfab.com/3d-models/9fc934738e8f4aacb7aa1f008bbd8556) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Vima Kadphises with Shiva and Nandi](https://sketchfab.com/3d-models/d6166dc7d8424ccdbd84eed9093f6a65) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Kanishka I with Nana](https://sketchfab.com/3d-models/38bde23c62064908a3a29fa56598dd15) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Kanishka I with Mithras](https://sketchfab.com/3d-models/520789aa1dab44dc81c8a51a568e4d1f) | Frank McMains | Owner not named |
| Market | [Tetradrachm of Kanishka I with the wind god](https://sketchfab.com/3d-models/b6b1ea06d0094796bb5d93c1503257c8) | Frank McMains | Owner not named |
| Market | [Rupee of Muhammad Shah](https://sketchfab.com/3d-models/e99f78a9f69843c6b9681f81ec91e045) | Frank McMains | Owner not named |
| Market | [Rupee of Alamgir II](https://sketchfab.com/3d-models/d9cda5e37d3141d58247e3c94263e49e) | Frank McMains | Owner not named |
| Market | [Rupee of Shah Alam II](https://sketchfab.com/3d-models/19d374beda1f4e88a34f8e829f3c6e45) | Frank McMains | Owner not named |
| Market | [Die for striking mohurs](https://sketchfab.com/3d-models/27e6eca9a96848e4b8e5a530fb66cc04) | Frank McMains | Owner not named |
| Market | [Drachm of Vijayasena](https://sketchfab.com/3d-models/a32756211575479da9f03781525589c8) | Frank McMains | Owner not named |
| Market | [Coin of the Western Satraps](https://sketchfab.com/3d-models/1613773e667e43958f9e3bdc671d22ab) | Frank McMains | Owner not named |
| Market | [Drachm of Rudrasena III](https://sketchfab.com/3d-models/6526d00a253e42bbab32d7c8fcc7a4c5) | Frank McMains | Owner not named |
| Market | [Coin with bull and horseman](https://sketchfab.com/3d-models/52029dd76a614e7487189762912ada61) | Frank McMains | Owner not named |
| Market | [Gadhaiya paisa](https://sketchfab.com/3d-models/7b5baf487d2140378eabb5d203ddb294) | Frank McMains | Owner not named |
| Market | [Ashtray in the shape of a shoe](https://sketchfab.com/3d-models/247a63b2af2842beacd5a3826303765d) | German Maritime Museum | German Maritime Museum, I/10245/07 Pos.11.3 |
| Copper Bell | [Prayer wheel](https://sketchfab.com/3d-models/b4528bbeb49147109dc3170c5dbf4c1f) | subhilashps | Owner not named |
| Lip | [Chinese bowl in silver mounts](https://sketchfab.com/3d-models/76660da5c6c74d2e912b1321528acbcc) | The Hunt Museum | The Hunt Museum, Limerick, DG 098 |
| Lip | [Belt buckle with an eagle](https://sketchfab.com/3d-models/beef5eda714045bbb745dce318c2ac09) | Wojciech Szczekan, Virtual Museums of Małopolska | Ignacy Łukasiewicz Regional Museum in Gorlice, MRG PTTK, KW nr 1971 |
| Lip | [Seal of Caius Valerius Avitus](https://sketchfab.com/3d-models/9a057a84379b4a95836adf6aec7ff75f) | Museu Nacional Arqueològic de Tarragona (optimised by M. Mercè Grau Salvat from a model by Global Digital Heritage) | Museu Nacional Arqueològic de Tarragona, MNAT 45427 |
| Market | [Padlock that somebody tried to open](https://sketchfab.com/3d-models/bdbad12e9bab41c6ae4507456fbab40d) | Virtual Museums of Małopolska | Marcin Mikuła Locksmithing Museum in Świątniki Górne. On loan from Witold Szczygieł |
| Market | [Oval coin from a castle moat](https://sketchfab.com/3d-models/647621c6736549569f7ae6b52578242e) | 福岡市埋蔵文化財センター【公式】 | Fukuoka City Archaeological Center, 050302001 |
| Iron Bell | [Tulwar, a computer model](https://sketchfab.com/3d-models/6da2b5b66ab8469bab24bd8809175810) | Tuesdee__ | Owner not named |
| Iron Bell | [Head of a spear from India](https://sketchfab.com/3d-models/1afd3db8c5f5480791cd4b9894a4a50d) | tyrkir4 | Owner not named |
| Lip | [Mortar with two lions](https://sketchfab.com/3d-models/df7742522d204d518ecf15d3b1a6fd14) | Giravolt (model: NovaScan, text: Àlex Rebollo) | Biblioteca Museu Víctor Balaguer, Vilanova i la Geltrú, BMVB-1924. Gift of Eduardo Jalón Larragoiti |
| Lip | [Silver drachm, perhaps of King Hermaios](https://sketchfab.com/3d-models/668496a41ff1465395fc69d430ecc055) | Frank McMains | Owner not named, ASD_04 |
| Bronze Bell | [Horus as a falcon](https://zenodo.org/records/18949215) | The Hunt Museum | The Hunt Museum, Limerick, MG 006 |
| Lip | [Bird-headed guardian with a prayer wheel](https://sketchfab.com/3d-models/5374b8d044b34bf6b9bdc2f3d70e8820) | 3Dystopia | Owner not named |
| Body | [The Aranäs helmet](https://zenodo.org/records/18860514) | National Historical Museums, Thomas Eriksson | Swedish History Museum, Stockholm, 116708_HST |
| The Hold | [Blowing engine from Surahammar](https://sketchfab.com/3d-models/blowing-engine-862a361875134741af1167f2cd26d389) | Skebobruks museum | Owner not named |
| The Hold | [Cart with a lump of new iron](https://sketchfab.com/3d-models/iron-smelt-transfer-cart-78683c34ef394476a5d7cd4c79e4aae0) | Skebobruks museum | Owner not named |
| The Hold | [Barrow for iron bars](https://sketchfab.com/3d-models/bar-iron-cart-ed2719388c7748e4a4cee6d5cca2d097) | Skebobruks museum | Owner not named |
| The Hold | [Plaque of HMCS Niobe](https://sketchfab.com/3d-models/hmcs-niobe-plaque-67da564516d941aa9dd01f97aaf4e8d9) | The Watt Institution | The Watt Institution |
| The Hold | [Heavy steam hammer from Ramnäs](https://sketchfab.com/3d-models/heavy-duty-steam-hammer-826ae4cfad1f4db3a9d0eafc5c034dd1) | Skebobruks museum | Owner not named |
| The Hold | [Steam hammer from Strömsberg](https://sketchfab.com/3d-models/steam-hammer-8655e939afe2493cb4c16ff70b87c378) | Skebobruks museum | Owner not named |
| The Hold | [Anvil of a giant hammer](https://sketchfab.com/3d-models/steam-hammer-base-4f615fbfad0f47cc9096a48e874c6817) | artfletch | Wellington Park, Royal Arsenal, Woolwich |
| The Hold | [Rolling mill with grooved rolls](https://sketchfab.com/3d-models/heavy-section-rolling-mill-80e01ff6ebc24bc9a4f784eddcfab047) | Skebobruks museum | Owner not named |
| The Hold | [Bell of a mine lift](https://sketchfab.com/3d-models/liftbel-b7557fca75bd452b8d9783c73fc675df) | 3dnederlandsmijnmuseum | Nederlands Mijnmuseum |
| The Hold | [Train of rolling mills from Ramnäs](https://sketchfab.com/3d-models/heavy-section-rolling-mills-23b0ede95bf440ebb506644dbd8bcfa0) | Skebobruks museum | Owner not named |
| The Hold | [Iron shear from Ramnäs](https://sketchfab.com/3d-models/shear-6cead04da218489f969b1b26be432323) | Skebobruks museum | Owner not named |
| The Hold | [Trip hammer from Strömsberg](https://sketchfab.com/3d-models/trip-hammer-c9b552475cb94d03ac60d3e486dc1520) | Skebobruks museum | Owner not named |
| The Hold | [Mumbling hammer from Strömsberg](https://sketchfab.com/3d-models/mumbling-hammer-06ac57e54bbf47b1be86fa65450ac8f9) | Skebobruks museum | Owner not named |
| The Hold | [Sceptre given by King Władysław Jagiełło](https://sketchfab.com/3d-models/rectors-sceptre-of-king-wadysaw-jagieo-73d5021049654ef4af7ee515f071a44b) | Virtual Museums of Małopolska, Wojciech Szczekan | Jagiellonian University Museum, Collegium Maius, MUJ-132-A |
| The Hold | [Sceptre of the Faculty of Law](https://sketchfab.com/3d-models/faculty-of-law-and-administration-sceptre-869c3ced441e47349f099c563e013170) | Virtual Museums of Małopolska, Wojciech Szczekan | Jagiellonian University, MUJ-380-Y |
| The Hold | [Sceptre of the Faculty of Medicine](https://sketchfab.com/3d-models/jagiellonian-university-medical-faculty-sceptre-c82c7d4858b24c519ada4132331cdfe8) | Virtual Museums of Małopolska, Wojciech Szczekan | Jagiellonian University, MUJ-381-Y |
| The Hold | [Sceptre of Cardinal Oleśnicki](https://sketchfab.com/3d-models/rectors-sceptre-from-olesnickis-bequest-e2be7c8530c848f48c459b9bff591a57) | Virtual Museums of Małopolska, Wojciech Szczekan | Jagiellonian University Museum, Collegium Maius, MUJ-130-A |
| The Hold | [Cross of a cardinal](https://sketchfab.com/3d-models/cardinals-cross-6605ebfda2164f818c5621da6503a5ad) | Virtual Museums of Małopolska | Holy Sepulchre Parish in Miechów, Museum of Miechów Land, MZM/D/S/44 |
| The Hold | [Processional cross from the Faroe Islands](https://sketchfab.com/3d-models/halgikrossur-processional-cross-347be9e9b58b467bbd1b0907e0e7c7ec) | Faroe Islands National Museum | Faroe Islands National Museum |
| The Hold | [Two jugs for wine and water](https://sketchfab.com/3d-models/altar-cruet-and-tray-set-1cf6783d597942f2a19f9aae2e23ec00) | Virtual Museums of Małopolska | Holy Sepulchre Parish in Miechów, Museum of Miechów Land, MZM/D/S/56, 57 |
| The Hold | [Small hanging Kannon](https://sketchfab.com/3d-models/e1610ba2757641368aaa9677788dd3f8) | Fukuoka City Archaeological Center | Fukuoka City Archaeological Center, 966401308 |
| The Hold | [Edgar Degas, painter and sculptor](https://sketchfab.com/3d-models/edgar-degas-8b304c5cb36b4d9189fc7a1d86f4b084) | pattarrian | Musée des Beaux-Arts de Pau |
| The Hold | [Józef Szujski, historian](https://sketchfab.com/3d-models/bust-of-jozef-szujski-f3e38e8d27444612838f25a070091c1c) | Virtual Museums of Małopolska | Museum of Kraków, MHK 3492/III |
| The Hold | [Jan Matejko, painter](https://sketchfab.com/3d-models/the-bust-of-jan-matejko-0c4ec0d57dcb40d08be7f1171c6afa80) | Virtual Museums of Małopolska | National Museum in Kraków, MNK IX/4397, gift of the sculptor |
| The Hold | [Athena with her helmet](https://sketchfab.com/3d-models/bust-of-athena-d1cbaa9886264f5480871f2cfea26ee4) | David Wehrly, MSU Broad Art Museum | Broad Art Museum, Michigan State University, 2009.13.4 |
| The Hold | [Minerva from a Roman fort](https://sketchfab.com/3d-models/bust-of-minerva-5abcf6e6c3c3465397f112c6f8320ac6) | ANGUSalive Museums Galleries Archives | Angus Council Collections, Meffan Museum & Art Gallery, F1998.1127 |
| The Hold | [Parade armour of King Erik XIV](https://sketchfab.com/3d-models/the-parade-armour-of-king-erik-xiv-of-sweden-bd189bba7d9e4924b12826a6d68200d9) | The Royal Armoury (Livrustkammaren) | The Royal Armoury (Livrustkammaren) |
| The Hold | [Sword, bent before it was laid down](https://sketchfab.com/3d-models/db-2918-sword-from-werkhoven-b27de734388947bcab0fb85a86ef43fe) | Cultural Heritage Agency of the Netherlands | Cultural Heritage Agency of the Netherlands, DB 2918 |
| The Hold | [Point of a bronze dagger-axe](https://sketchfab.com/3d-models/631cb917d15946d5b5bf0cb15ef6c027) | Kagoshima Prefectural Archaeology Center | Kagoshima Prefectural Archaeology Center |
| The Hold | [Sword guard with cock and hen](https://sketchfab.com/3d-models/schwertstichblatt-tsuba-8a15cc1e66d247edb7f5fa3e36eeebf4) | Museum für Kunst und Gewerbe Hamburg | Museum für Kunst und Gewerbe Hamburg, 1881.851 |
| The Hold | [Sword guard with swallows in the rice](https://sketchfab.com/3d-models/tsuba-mit-schwalben-im-reis-4edf0c8432ce4d0b87abecb119a22c25) | Museum für Kunst und Gewerbe Hamburg | Museum für Kunst und Gewerbe Hamburg, 1893.382 |
| The Hold | [Seal of somebody on a coal barge](https://sketchfab.com/3d-models/seal-stamp-zegelstempel-od2-129-b93c00d960b94704868e2fcb6be0a1f0) | Museum Batavialand | Museum Batavialand, OD2-129 |
| The Hold | [Small mirror from a well](https://sketchfab.com/3d-models/b0c65bb782314fd8a764a78017e8ad84) | Fukuoka City Archaeological Center | Fukuoka City Archaeological Center, 002736008 |
| The Hold | [Iron from the sky, Mundrabilla](https://sketchfab.com/3d-models/mundrabilla-m1130-1ac0a0a2784a45e5ade46f130d60802d) | Harvard Library | Harvard University, Mineralogical and Geological Museum, M1130 |
| The Hold | [Iron from the sky, Djebel In-Azzene](https://sketchfab.com/3d-models/djebel-in-azzene-m1084-d6d7cb014fa545d08f8a69ba7a71925e) | Harvard Library | Harvard University, Mineralogical and Geological Museum, M1084 |
| The Hold | [Antimony, as nature made it](https://sketchfab.com/3d-models/native-antimony-a05c5e1787764790a2c15afed95f911f) | The Watt Institution | The Watt Institution |
| The Hold | [Buddhist bell with a dragon](https://sketchfab.com/3d-models/bronze-buddhist-bell-092ff1d1a3c14130931cb96502d5929a) | KOREA HERITAGE SERVICE [KHS] | Owner not named |
| The Hold | [Bell in the museum of Bormio](https://sketchfab.com/3d-models/bormio-sondrio-campana-museo-civico-5b104e2f2232488f80af95c4d5747f1e) | Nicolò Lanza | Museo Civico di Bormio |
| The Hold | [Apparatus that made gases liquid](https://sketchfab.com/3d-models/cascade-apparatus-for-liquefying-gases-01b7a3ab32f44385949e87e580207e11) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 4477; 488/V |
| The Hold | [Apparatus for liquid hydrogen](https://sketchfab.com/3d-models/hydrogen-liquefier-25ec52ae5e5c4561aa3aa54a054e2078) | Virtual Museums of Małopolska | Jagiellonian University Museum, Collegium Maius, 4458; 469/V |
| The Hold | [Small cup of lead](https://sketchfab.com/3d-models/small-lead-liquor-cup-781b804c0c974a90b22bb033eafc17c5) | Fukuoka City Archaeological Center | Fukuoka City Archaeological Center, 891805524 |
| The Hold | [Candle holder from a sunken ship](https://sketchfab.com/3d-models/candleholder-steekkandelaar-ou34-77-4300e320d52c4106af1a84880b85f138) | Museum Batavialand | Museum Batavialand, OU34-77 |
| The Hold | [Model hammer for a name day](https://sketchfab.com/3d-models/model-of-a-power-hammer-8f243f196bf3479393a5c0116e8fb935) | Virtual Museums of Małopolska, Wojciech Szczekan | Private archive, shown by Mościce Art Centre, CSM/F/P/ZSZ/009 |
| The Hold | [Paperweight made in a printing house](https://sketchfab.com/3d-models/high-paperipaino-paperweight-cf477c14dcef48f39de2644a0d5d0d9c) | Traffic Museums Association / Trafiikki-museot | Päivälehti Museum, Finland, pm23 |
| The Hold | [Round instrument of the royal shrine](https://sketchfab.com/3d-models/jongmyo-jerye-instrument-09-2f373dba7a1a4155acdbc585cc2f3a4e) | KOREA HERITAGE SERVICE [KHS] | Owner not named |
| The Hold | [Long trumpet with a red flag](https://sketchfab.com/3d-models/jongmyo-jerye-instrument-18-adc732d625144cb2963aafd27fc35b38) | KOREA HERITAGE SERVICE [KHS] | Owner not named |
| The Hold | [Long furnace from Ramnäs](https://sketchfab.com/3d-models/wood-gas-furnace-vallugn-d6a39f453785490bb91dfec3ddbb2974) | Skebobruks museum | Owner not named |
| The Hold | [Water pipe of a Roman villa](https://sketchfab.com/3d-models/canonada-de-plom-mnat-tv93-145-c6bddfdf346d42f685091221ad36d0d1) | Museu Nacional Arqueològic de Tarragona | Museu Nacional Arqueològic de Tarragona, MNAT TV93-145 |
| The Hold | [Cart for charcoal](https://sketchfab.com/3d-models/charcoal-cart-0e0651a35c2d4761ad1b1c0bdf629fb2) | Skebobruks museum | Owner not named |
| The Hold | [Ore cart with a pile of pig iron](https://sketchfab.com/3d-models/iron-ore-cart-3adafd33222d4312b00084215778a88e) | Skebobruks museum | Owner not named |
| The Hold | [Pumping engine from the docks](https://sketchfab.com/3d-models/eighteenth-century-steam-pumping-engine-edc6085264a54375946ed9a60dc4a915) | The Watt Institution | The Watt Institution, 2009.5 |
| The Hold | [Furnace fired with wood gas](https://sketchfab.com/3d-models/wood-gas-furnace-vallugn-28239e956b5c430c8069d851df86ee18) | Skebobruks museum | Owner not named |
| The Hold | [Lion and serpent](https://sketchfab.com/3d-models/lion-au-serpent-1832-3d-scan-louvre-museum-5441a05d725541cabebfc867182b10fe) | Alula Tesfay Asfha | Louvre Museum, Paris |
| The Hold | [Stone thrower from a wreck](https://sketchfab.com/3d-models/american-shoal-bronze-cannon-wreck-pedrero-4ccac4ddaefe425f88cd3588e046c1d2) | NOAA's Florida Keys National Marine Sanctuary | Silver River Museum, Ocala, Florida |
| The Hold | [Water clock of a Korean palace](https://sketchfab.com/3d-models/clepsydra-of-changgyeonggung-palace-fae0aaa386aa4889903534e8166f7cbd) | KOREA HERITAGE SERVICE [KHS] | Changgyeonggung Palace |
| The Hold | [Steam engine for the farm](https://sketchfab.com/3d-models/frick-steam-engine-b0261fa346c344cabd3673b128464741) | Jefferson Patterson Park and Museum | Jefferson Patterson Park and Museum |
| The Hold | [Balzac in his cloak](https://sketchfab.com/3d-models/monument-a-balzac-0de8117fc262431e81066cba6697bc6c) | pattarrian | Middelheim Museum, Antwerp |
| The Hold | [Lancashire hearth from Strömsberg](https://sketchfab.com/3d-models/lancashire-hearth-0d3ce81a78a44555af05bedf7082c5a1) | Skebobruks museum | Owner not named |
| The Hold | [Seal with the sign for “good”](https://sketchfab.com/3d-models/a9f58a777aa340d28d05736f2b670f2c) | Fukuoka City Archaeological Center | Fukuoka City Archaeological Center, 131431001 |
| The Hold | [The Serf](https://sketchfab.com/3d-models/le-serf-by-henri-matisse-bronze-sculpture-7d0cb80a1f5842ada405e510523e5a77) | Andrew Sink | San Francisco Museum of Modern Art, 50.6095, Bequest of Harriet Lane Levy. The sculptor's estate claims rights in the work |
| The Hold | [Kollón, a Mapuche mask](https://sketchfab.com/3d-models/kollon-mapuche-metalico-861fbe90dce04915a0944a6c93e472c4) | Museo Nacional de Historia Natural de Chile | Museo Nacional de Historia Natural de Chile, 97.3.4 |
| The Hold | [Copper face from a memorial hall](https://sketchfab.com/3d-models/gargoyle-copper-plate-scans-with-iphone12-pro-54b83c3d644e491687e6dba3e9f21750) | seirogan | Tokyo Reconstruction Memorial Hall |

<!-- /works:by -->

**What was changed.** The copies are lighter than the originals: fewer triangles, smaller pictures. Many were turned upright
and brought to their stated size. Where a file did not say how its surface shines, that was estimated. The list
`sources.json` in each archive of works says it work by work.

## Rules for labels

- Only what the holder's record or another opened page says. A guess is called one.
- What is not known is named: maker, date, place, number.
- An enlargement says how many times; it is never passed off as the work.
- Sacred works stand raised, take part in no game and are not for sale. Nobody is to walk above them; two images still have to move for this, see [the rooms](ROOMS.md).
- Objects the museum made itself to explain a step of the craft say so on their label.

## The rest of this repository

Code, drawings and texts carry no licence yet. The icons of the README come from [Lucide](https://lucide.dev), under the
[ISC licence](readme-kit/LICENSE-lucide.txt). The microphone at the great bell is "mic" of Google's
[Material Icons](https://fonts.google.com/icons), under the [Apache licence 2.0](https://www.apache.org/licenses/LICENSE-2.0).
