import { Redis } from '@upstash/redis'

// Lazy singleton — prevents build-time failures when env vars are absent.
let _redis: Redis | null = null

export function getRedis(): Redis {
  if (!_redis) {
    const url   = process.env.UPSTASH_REDIS_URL
    const token = process.env.UPSTASH_REDIS_TOKEN

    if (!url || !token) {
      throw new Error(
        'Missing UPSTASH_REDIS_URL or UPSTASH_REDIS_TOKEN environment variables. ' +
        'Set them in your .env.local (dev) or Vercel/Render dashboard (prod).'
      )
    }

    _redis = new Redis({ url, token })
  }
  return _redis
}

// Redis key for the FIFO job queue.
// Worker does BLPOP; API routes do RPUSH (append to tail).
export const JOBS_QUEUE = 'murotal:jobs'
