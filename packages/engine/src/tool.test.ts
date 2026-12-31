import { describe, expect, it } from 'vitest'
import { laptop, office, tester } from './test-support/scenario.ts'
import { isTool } from './tool.ts'

describe('isTool', () => {
  it('knows what the player carries around', () =>
    expect(
      [tester('testerMain'), tester('testerRemote'), laptop(), office.devices[0]!].map(isTool),
    ).toEqual([true, true, true, false]))
})
