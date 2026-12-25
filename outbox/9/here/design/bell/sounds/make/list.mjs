import { writeFileSync } from 'node:fs'
const C = 'https://commons.wikimedia.org/wiki/File:', A = 'https://archive.org/details/'
const com = (use, choice, file, maker, licence, seconds, kB, struck, where, note = '') => ({ use, choice, file, page: C + encodeURIComponent(file.replaceAll(' ', '_')), maker, licence, seconds, kB, struck, where, note })
const arc = (use, choice, id, file, maker, licence, seconds, kB, struck, where, note = '') => ({ use, choice, file, page: A + id, get: `https://archive.org/download/${id}/${file}`, maker, licence, seconds, kB, struck, where, note })
const W = (use, choice, file, maker, seconds, kB, struck, where, note) => com(use, choice, `WWS ${file}.ogg`, `Work With Sounds / ${maker}`, 'CC BY 4.0', seconds, kB, struck, where, note), PDM = 'Public Domain Mark 1.0', Z = 'CC0'
const rows = [
  com('gong and cymbals', 1, 'Audio Zill big 3.mp3', 'Hadi', Z, 55.7, 880, 'pair of cymbals from Nepal, 25 cm', 'not stated'),
  com('gong and cymbals', 1, 'Audio Zill big 1.mp3', 'Hadi', Z, 29.3, 468, 'cymbal from Nepal, 23 cm', 'not stated'),
  com('gong and cymbals', 2, 'Audio Zill big 2.mp3', 'Hadi', Z, 54.2, 857, 'cymbal from Nepal, 23 cm', 'not stated'),
  com('small bells, anklets', 2, 'Audio Zill small 1.mp3', 'Hadi', Z, 25.3, 406, 'small cymbal from Nepal, 7 cm', 'not stated', 'near to manjira'),
  com('small bells, anklets', 2, 'Audio Zill small 2.mp3', 'Hadi', Z, 47.8, 757, 'small cymbal from Nepal, 7 cm', 'not stated', 'near to manjira'),
  arc('gong and cymbals', 1, 'aporee_63069_72550', 'GongArrchivesD20240226124955.wav', 'Jean-François Cavro', PDM, 126.7, 32732, 'a gong made about 1938 in the shipyard of Dunkirk, used in a boxing hall', 'City Archives, Dunkirk, France', 'the only single gong found as a full wave file; steel or bronze is not stated'),
  arc('gong and cymbals', 2, '10-min-gong-bath-8-5-24', 'Gong-Practice-8-5-24-ORIG.wav', 'Gordon Rosenberg', 'CC BY 4.0', 705.7, 132324, 'four bronze gongs, one player', 'studio, Boise, Idaho, USA', 'long and mixed; only a clear single stroke would serve'),
  com('gong and cymbals', 3, 'Gong or bell vibrant.ogg', 'stephan (pdsounds.org)', 'Public domain', 64, 1378, 'a gong played with the finger', 'not stated'),
  com('bells', 1, 'Sound recording of a hand-forged Nepalese Full Moon singing bowl (346.3 Hz, F4).wav', 'JAMBATI eu', 'CC BY 4.0', 29.8, 5588, 'hammered bowl from the Kathmandu Valley, 128 mm, 404 g, one stroke, 346.3 Hz', 'studio, Bratislava, Slovakia', 'best described of all; the metal nearest to kansa'),
  com('bells', 2, 'The sound of a singing bowl.wav', 'Valera N. Trubin', 'CC BY 4.0', 27.6, 4756, 'a singing bowl', 'not stated'),
  W('bells', 1, 'Bellfoundry8211firsttrialofthebell', 'Museum of Municipal Engineering, Kraków', 10.6, 125, 'a new bell of 78 copper, 22 tin, struck with a wooden peg before its clapper is hung', 'Felczyński foundry, Taciszów, Poland', 'the first sound of a bell'),
  com('bells', 2, 'Striking a bell 15cm large.ogg', 'stephan (pdsounds.org)', 'Public domain', 60.9, 1478, 'a bell 13 cm wide, 15 cm high, struck in four ways', 'not stated', 'four strengths and mallets of one bell'),
  com('bells', 3, 'Bienenkorbglocke.1133.Hz.ogg', 'Membeth', Z, 21.7, 497, 'a beehive bell, main tone 1133 Hz', 'not stated'),
  com('bells', 3, 'WWS Firedepartmentbell.ogg', 'Work With Sounds / Konrad Gutkowski', 'CC BY 4.0', 20.2, 273, 'bell of a fire engine, end of the 19th century', 'Germany'),
  arc('carillon', 1, 'aporee_62857_72313', 'DomkyrkansKlockspelHrnsand.mp3', 'lgspang', PDM, 63.2, 1617, 'bells of a carillon, one at a time, by their wires', 'cathedral tower, Härnösand, Sweden', 'single strokes from close by, just what is needed; church bells: to measure, not to play as they are'),
  arc('chain', 1, 'aporee_54651_62505', '13720913stoneschainedit.mp3', 'Peter Cusack', 'CC BY 3.0', 117.1, 4576, 'five links of an old rusty chain, by hand and with stones', 'Romney Marsh, UK', 'large links ring and clink'),
  arc('chain', 2, 'aporee_71871_83937', 'PetrusMJRailingNearWater.mp3', 'pullolapetrus', PDM, 144.8, 5660, 'chains swinging in the wind on a metal railing', 'Liepaja, Latvia', 'taken from inside the metal; traffic and birds in it'),
  W('chain', 2, 'Tumblingbarrel', 'Konrad Gutkowski', 27.1, 346, 'chain links in a drum', 'Chain Forge Museum, Fröndenberg, Germany', 'loud machine; for the Ironworks at most'),
  W('fire', 1, 'Blacksmith8217sanvil', 'La Fonderie', 120.4, 1495, 'red iron on an anvil, by hand', 'workshop, Molenbeek, Brussels, Belgium', 'smith Felix Dawlat'),
  W('fire', 1, 'Fireoftheforge', 'La Fonderie', 17.6, 357, 'fire of a forge', 'workshop, Molenbeek, Brussels, Belgium'),
  W('fire', 1, 'Bellfoundry8211warmingupadrainpipebeforecastingabell', 'Museum of Municipal Engineering, Kraków', 44.6, 442, 'charcoal glowing in the runner, before the bronze is let in', 'Felczyński foundry, Taciszów, Poland', 'exactly the runner of our casting floor'),
  W('fire', 2, 'Bloweroftheforge', 'La Fonderie', 22.9, 318, 'blower and fire', 'workshop, Molenbeek, Brussels, Belgium'),
  W('fire', 2, 'Bellfoundry8211formingafalsebell', 'Museum of Municipal Engineering, Kraków', 15.2, 128, 'the board that sweeps the clay form of a bell', 'Felczyński foundry, Taciszów, Poland', 'the thought of the Round itself: the gap in the mould'),
  W('fire', 3, 'Bellfoundry8211soundscap', 'Museum of Municipal Engineering, Kraków', 102.2, 1285, 'a bell foundry at work', 'Felczyński foundry, Taciszów, Poland'),
  arc('fire', 1, 'aporee_53801_61505', 'FabriquedeGamelan.wav', 'Xavier Vochelle', PDM, 190.7, 32847, 'gongs being hammered, ground and tuned', 'gong forge near Solo, Java, Indonesia', 'nearest to the kansa smiths found open; must be named as Java'),
  arc('fire', 2, 'aporee_22317_25900', 'marrakeshMedinaBlacksmith140226.mp3', 'udo noll', 'CC BY 3.0', 180.1, 7039, 'a smith at work', 'Souk Haddadine, Marrakesh, Morocco', 'voices of a market in it'),
  arc('fire', 2, 'aporee_26643_30744', 'WeihnachtsmarktSiegburgDerSchmiedheiztseinFeuerundSchmiedet.mp3', 'Matthes', PDM, 144.6, 3393, 'bellows worked by foot, then white-hot iron', 'Siegburg, Germany', 'market in the background'),
  arc('wind', 1, 'aporee_53569_61223', 'FlagpoleSouthwold.mp3', 'david.j.pitt', PDM, 65, 2546, 'high wind on a tall metal pole, from inside and outside', 'Southwold, UK'),
  arc('wind', 1, 'aporee_30719_35330', 'JakobGlockTheMast.wav', 'djake', PDM, 272, 70284, 'wind passing through a radio mast', 'Carn Brea, Cornwall, UK'),
  arc('wind', 2, 'aporee_30692_35302', 'mast.mp3', 'Nicolas Germain', PDM, 101.7, 3973, 'wind inside a tube', 'Digulleville, France'),
  arc('wind', 2, 'aporee_12908_15129', 'tvora1.mp3', 'alas23/sala', PDM, 153.2, 5983, 'wind in a metal fence', 'Utena, Lithuania'),
  arc('steps', 2, 'aporee_74633_87333', 'kallitheastationpassageway135pmEDITED.wav', 'alexandrosbarlas', PDM, 280.5, 78891, 'many people on a metal footbridge', 'Kallithea, Athens, Greece', 'trains below; no single clean step. No open recording of steps on copper, brass, silver or iron plate was found'),
  W('clock', 1, 'Alarmclockticking', 'Technical Museum of Slovenia', 59.4, 514, 'a clock of about 1910', 'Museum of Recent History, Celje, Slovenia', 'for the Hours'),
  W('making', 2, 'File', 'Werstas', 68.6, 985, 'a goldsmith files', 'Jyväskylä, Finland', 'for the Body ring or a game of making'),
]
const refused = [
  ['Ghanta, struck with a leather mallet (Commons, from Freesound 274316)', 'CC0', 'A ritual bell of the kind that is never struck here. The licence would allow it, the rule of the house does not.'],
  ['09 Temple bells, New Delhi (archive.org, aporee_51432_58687)', PDM, 'Bells of an evening prayer: a sacred recording. The same for the temples of Puducherry, Jodhpur, Khirki and Yuksom in the same archive.'],
  ['Daedeoksa temple bell; Buddhist temple bell, Phú Quốc; long_temple_bell (archive.org)', PDM, 'Sacred use; the last names neither maker nor place.'],
  ['Totenglocke aus der Friedhofskapelle (Commons)', 'CC BY 4.0', 'A death knell.'],
  ['Cowbells and drums of Karnataka, Janapada Loka (Commons)', 'CC BY-SA 4.0', 'Share-alike is outside our rule. The only clean Indian bells found: worth asking the maker, Subhashish Panigrahi, for CC BY.'],
  ['Japanese rin; church bells of Szeged and Quebec; coins, music box, wall clock by Luis Alvaz (Commons)', 'CC BY-SA 4.0', 'Share-alike.'],
  ['Everything on freesound.org', 'not read', 'The site refuses automated reading. A person would have to look there.'],
]
writeFileSync(new URL('../recordings.json', import.meta.url), JSON.stringify(rows, null, 1) + '\n')
const uses = [...new Set(rows.map((r) => r.use))], cell = (s) => String(s).replaceAll('|', '/'), size = (k) => (k >= 1000 ? (k / 1000).toFixed(1) + ' MB' : k + ' KB')
const md = `# Open recordings for the Great Bell

Read on 25 December 2026. **Nothing was downloaded and nobody has listened to any of these.** What was struck is what the maker's page says.
Licences: for Commons each file's own page was read, for the Internet Archive each item's own record. Order of choice: 1 first, 2 spare, 3 only if nothing better.

**The plain result: no open recording, made in India, of one bell or one gong struck singly was found.** What there is from India is worship (not used) or share-alike (not allowed). The best way to Indian metal is to record it: see the end.

**About "Public Domain Mark".** Items of the sound map *radio aporee* carry this mark, set at upload. It is a statement, not a licence like CC0. Whether it is enough is open. Without these items ${rows.filter((r) => r.licence !== PDM).length} of ${rows.length} remain; the carillon, the wind and the single gong would then have none in first place.

${uses.map((u) => `## ${u[0].toUpperCase() + u.slice(1)}\n\n| Choice | File and page | Maker | Licence | Length | Size | What was struck | Where | Note |\n|---|---|---|---|---|---|---|---|---|\n${rows.filter((r) => r.use === u).sort((a, b) => a.choice - b.choice).map((r) => `| ${r.choice} | [${cell(r.file)}](${r.page}) | ${cell(r.maker)} | ${r.licence} | ${r.seconds} s | ${size(r.kB)} | ${cell(r.struck)} | ${cell(r.where)} | ${cell(r.note)} |`).join('\n')}`).join('\n\n')}

First choices together: ${rows.filter((r) => r.choice === 1).length} files, ${(rows.filter((r) => r.choice === 1).reduce((s, r) => s + r.kB, 0) / 1000).toFixed(0)} MB. Download addresses of the Archive are in \`recordings.json\` under \`get\`; on Commons the file lies behind the page.

## Not used, and why

| What | Licence | Why |
|---|---|---|
${refused.map((r) => `| ${r.join(' | ')} |`).join('\n')}

Share-alike, NC, ND and "free download" were left out throughout. The 124 recordings from Vienna (CC BY 4.0) are already on this machine and stay the source of the eight voices.

## What to record in India

One day with a kansa smith, a dhokra caster and a bidri workshop would replace every guess below. New instruments from the workshop, none from worship; close microphone, dry room, 48 kHz, 24 bit, each stroke three times soft, middle, hard, left to ring out.
1. A kansa gong and a kansa bowl, 20 to 60 cm. 2. New bells of brass and of bronze, three sizes. 3. A string of ghungroo. 4. A sheet of copper, brass, iron, silver and a bidri plate, struck and stepped on. 5. The hammering of a kansa bowl, red-hot. 6. A chain with thick links.
`
writeFileSync(new URL('../RECORDINGS.md', import.meta.url), md)
console.log(rows.length, rows.filter((r) => r.choice === 1).length, rows.filter((r) => r.licence === PDM).length)
