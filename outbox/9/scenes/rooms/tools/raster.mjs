// node raster.mjs <jobs.json>: draws each picture of the list [[from.svg, to.raw], ...] as plain bytes, three for a point
import fs from 'node:fs'
import sharp from 'sharp'
sharp.cache(false)
for (const [from, to] of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) { const { data, info } = await sharp(from, { limitInputPixels: false, unlimited: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); fs.writeFileSync(to, data); console.log(to.split(/[\\/]/).pop(), info.width, info.height, info.channels) }
