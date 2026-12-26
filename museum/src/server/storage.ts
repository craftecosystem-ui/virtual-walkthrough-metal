import 'server-only'
import fs from 'node:fs'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

export interface StoredObject {
  key: string
  size: number
}

export interface PresignedUpload {
  uploadUrl: string
  method: 'PUT'
  headers: Record<string, string>
  expiresIn: number
}

export interface StorageDriver {
  readonly kind: 'local' | 's3'
  save(key: string, data: Readable, contentType: string): Promise<StoredObject>
  remove(key: string): Promise<void>
  read(key: string): Promise<Buffer | null>
  readRange(key: string, start: number, end: number): Promise<Buffer | null>
  stat(key: string): Promise<{ size: number } | null>
  urlFor(key: string): string
  presignPut?(key: string, contentType: string): Promise<PresignedUpload>
}

export const PRIVATE_PRINT_PREFIX = 'prints-pending/'

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/')

export class LocalDiskStorage implements StorageDriver {
  readonly kind = 'local' as const
  readonly root: string
  readonly publicPrefix: string

  constructor(root: string, publicPrefix = '/media') {
    this.root = path.resolve(root)
    this.publicPrefix = publicPrefix
  }

  filePath(key: string) {
    const p = path.resolve(this.root, key)
    if (!p.startsWith(this.root + path.sep)) throw new Error('invalid storage key')
    return p
  }

  async save(key: string, data: Readable): Promise<StoredObject> {
    const file = this.filePath(key)
    await fs.promises.mkdir(path.dirname(file), { recursive: true })
    try {
      await pipeline(data, fs.createWriteStream(file, { flags: 'wx' }))
    } catch (err) {
      await fs.promises.rm(file, { force: true })
      throw err
    }
    return { key, size: (await fs.promises.stat(file)).size }
  }

  async remove(key: string) {
    await fs.promises.rm(this.filePath(key), { force: true })
  }

  async read(key: string) {
    try {
      return await fs.promises.readFile(this.filePath(key))
    } catch {
      return null
    }
  }

  async readRange(key: string, start: number, end: number) {
    let f: fs.promises.FileHandle | undefined
    try {
      f = await fs.promises.open(this.filePath(key), 'r')
      const size = Math.max(0, Math.min((await f.stat()).size, end + 1) - start), out = Buffer.alloc(size)
      const { bytesRead } = await f.read(out, 0, size, start)
      return out.subarray(0, bytesRead)
    } catch {
      return null
    } finally {
      await f?.close()
    }
  }

  async stat(key: string) {
    try {
      return { size: (await fs.promises.stat(this.filePath(key))).size }
    } catch {
      return null
    }
  }

  urlFor(key: string) {
    return `${this.publicPrefix}/${encodeKey(key)}`
  }
}

export interface S3Options {
  bucket: string
  region: string
  endpoint?: string
  publicBaseUrl?: string
  prefix?: string
}

export class S3Storage implements StorageDriver {
  readonly kind = 's3' as const
  readonly client: S3Client
  readonly bucket: string
  readonly prefix: string
  readonly publicBaseUrl: string

  constructor(opts: S3Options) {
    this.bucket = opts.bucket
    this.prefix = opts.prefix ? opts.prefix.replace(/^\/+/, '').replace(/\/?$/, '/') : ''
    this.client = new S3Client({
      region: opts.region,
      ...(opts.endpoint ? { endpoint: opts.endpoint, forcePathStyle: true } : {}),
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    })
    this.publicBaseUrl = (
      opts.publicBaseUrl ||
      (opts.endpoint
        ? `${opts.endpoint.replace(/\/$/, '')}/${opts.bucket}`
        : `https://${opts.bucket}.s3.${opts.region}.amazonaws.com`)
    ).replace(/\/$/, '')
  }

  private objectKey(key: string) {
    if (key.includes('..') || key.startsWith('/')) throw new Error('invalid storage key')
    return this.prefix + key
  }

  async save(key: string, data: Readable, contentType: string): Promise<StoredObject> {
    const upload = new Upload({
      client: this.client,
      params: { Bucket: this.bucket, Key: this.objectKey(key), Body: data, ContentType: contentType, CacheControl: CACHE_CONTROL },
      queueSize: 4,
      partSize: 8 * 1024 * 1024,
    })
    await upload.done()
    const s = await this.stat(key)
    return { key, size: s?.size ?? 0 }
  }

  async remove(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key) }))
  }

  read(key: string) {
    return this.get(key)
  }

  readRange(key: string, start: number, end: number) {
    return this.get(key, `bytes=${start}-${end}`)
  }

  private async get(key: string, Range?: string) {
    try {
      const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key), Range }))
      return r.Body ? Buffer.from(await r.Body.transformToByteArray()) : null
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
      if (status === 404 || status === 403) return null
      throw err
    }
  }

  async stat(key: string) {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key) }))
      return { size: Number(r.ContentLength ?? 0) }
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
      if (status === 404 || status === 403) return null
      throw err
    }
  }

  urlFor(key: string) {
    return `${this.publicBaseUrl}/${encodeKey(this.objectKey(key))}`
  }

  async presignPut(key: string, contentType: string): Promise<PresignedUpload> {
    const expiresIn = 15 * 60
    const cmd = new PutObjectCommand({ Bucket: this.bucket, Key: this.objectKey(key), ContentType: contentType, CacheControl: CACHE_CONTROL })
    const uploadUrl = await getSignedUrl(this.client, cmd, {
      expiresIn,
      signableHeaders: new Set(['content-type', 'cache-control']),
    })
    return { uploadUrl, method: 'PUT', headers: { 'Content-Type': contentType, 'Cache-Control': CACHE_CONTROL }, expiresIn }
  }
}

const CACHE_CONTROL = 'public, max-age=31536000, immutable'
