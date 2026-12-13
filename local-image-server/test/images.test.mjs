import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { sniffFormat, imageFileName, slugifyFileName, processImage } from '../src/images.js'

async function photo(width = 1600, height = 1200) {
  return sharp({ create: { width, height, channels: 3, background: { r: 250, g: 210, b: 40 } } }).jpeg().toBuffer()
}

test('sniffFormat reads file bytes, not the name', async () => {
  const buffer = await photo(20, 20)
  assert.equal(sniffFormat(buffer), 'jpeg')
  assert.equal(sniffFormat(Buffer.from('<html>not an image</html>')), null)
})

test('imageFileName uses the product slug and a number', () => {
  assert.equal(imageFileName({ slug: 'gel-pen-set' }, 3), 'gel-pen-set-3.webp')
  assert.equal(slugifyFileName('A5 Notebook / Blue'), 'a5-notebook-blue')
  assert.throws(() => imageFileName({}, 1))
})

test('processImage makes a small WebP main image and a thumbnail', async () => {
  const source = await photo(2400, 1800)
  const result = await processImage(source, { maxWidth: 1200, quality: 80 })
  assert.ok(result.main.length > 0)
  assert.ok(result.main.length < source.length, 'the WebP is smaller than the JPEG')
  const meta = await sharp(result.main).metadata()
  assert.equal(meta.format, 'webp')
  assert.ok(meta.width <= 1200)
  const thumb = await sharp(result.thumb).metadata()
  assert.ok(thumb.width <= 400)
  assert.equal(result.width, 2400)
})

test('processImage rejects a text file and an empty buffer', async () => {
  await assert.rejects(() => processImage(Buffer.from('hello')), /Only JPEG, PNG and WebP/)
  await assert.rejects(() => processImage(Buffer.alloc(0)), /empty/)
})

test('processImage rejects a file over the byte limit', async () => {
  const buffer = await photo(60, 60)
  await assert.rejects(() => processImage(buffer, { maxBytes: 10 }), /smaller than/)
})
