/** Returns the address as an unsigned 32-bit number, or null when it is not a dotted IPv4 address. */
export const parseIp = (text: string): number | null => {
  const parts = text.split('.')

  if (parts.length !== 4) {
    return null
  }

  let value = 0

  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) {
      return null
    }

    value = value * 256 + Number(part)
  }

  return value
}

export const formatIp = (address: number): string =>
  [24, 16, 8, 0].map((shift) => Math.floor(address / 2 ** shift) % 256).join('.')

/** The subnet masks of the prefixes 1 to 32. */
const masks = Array.from({ length: 32 }, (_item, index) => formatIp(2 ** 32 - 2 ** (31 - index)))

export const formatMask = (prefix: number): string => masks[prefix - 1]!

/** Returns the length of the prefix, or null when it is not a subnet mask that a computer can have. */
export const parseMask = (text: string): number | null => {
  const address = parseIp(text)
  const index = address === null ? -1 : masks.indexOf(formatIp(address))
  return index === -1 ? null : index + 1
}

export type AddressClass = 'loopback' | 'private' | 'public' | 'unusable'

const inRange = (address: number, network: string, prefix: number): boolean =>
  sameSubnet(address, parseIp(network) as number, prefix)

export const sameSubnet = (a: number, b: number, prefix: number): boolean => {
  const blockSize = 2 ** (32 - prefix)
  return Math.floor(a / blockSize) === Math.floor(b / blockSize)
}

/** Whether a device can have it: the first and the last address of a subnet have a special meaning. */
export const isHostAddress = (address: number, prefix: number): boolean => {
  const blockSize = 2 ** (32 - prefix)
  const host = address % blockSize
  return host !== 0 && host !== blockSize - 1
}

export const classifyAddress = (address: number): AddressClass => {
  if (inRange(address, '127.0.0.0', 8)) {
    return 'loopback'
  }

  if (inRange(address, '0.0.0.0', 8) || address >= (parseIp('224.0.0.0') as number)) {
    return 'unusable'
  }

  const isPrivate =
    inRange(address, '10.0.0.0', 8) ||
    inRange(address, '172.16.0.0', 12) ||
    inRange(address, '192.168.0.0', 16) ||
    inRange(address, '169.254.0.0', 16)

  return isPrivate ? 'private' : 'public'
}
