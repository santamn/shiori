const EPOCH = 1288834974657

export const tweetTime = (id: string): number => Number(BigInt(id) >> 22n) + EPOCH

export const idAt = (ms: number): string => String(BigInt(ms - EPOCH) << 22n)

export const isOlder = (a: string, b: string): boolean => BigInt(a) < BigInt(b)
