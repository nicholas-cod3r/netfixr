import type { Device } from './model.ts'

/**
 * Reads the address that is burnt into a network device. It may be typed with colons, dashes or without
 * anything between the digits. Returns null when it is not such an address.
 */
export const parseMac = (text: string): string | null => {
  const digits = text
    .trim()
    .toUpperCase()
    .replace(/(?<=\w)[:-](?=\w)/g, '')

  return /^[0-9A-F]{12}$/.test(digits) ? digits.match(/../g)!.join(':') : null
}

/** Empty for the devices that do without one in the simulation. */
export const macOf = ({ mac }: Device): string => mac ?? ''
