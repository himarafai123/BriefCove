import sharp from 'sharp'
import { Problem } from '../errors'
export async function normalizeImage(input: unknown) {
  if (input === undefined) return
  const error = new Problem(400, 'Attach a PNG, WebP or JPEG image up to 3 MB and 16 megapixels.')
  if (typeof input !== 'string' || input.length > 4194304) throw error
  try {
    const pipeline = sharp(Buffer.from(input, 'base64'), {
      limitInputPixels: 16000000,
      failOn: 'warning',
    })
    const { format, pages } = await pipeline.metadata()
    if (!['png', 'jpeg', 'webp'].includes(format) || (pages && pages !== 1)) throw error
    return new Uint8Array(
      await pipeline
        .rotate()
        .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer(),
    )
  } catch {
    throw error
  }
}
