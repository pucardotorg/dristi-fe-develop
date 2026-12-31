/**
 * What this device says about reaching the DSC signing app: a phone or tablet never can.
 */

/** What `navigator` says, as far as telling a phone or tablet from a computer needs. */
export type DeviceHints = { userAgent: string; maxTouchPoints: number };

/**
 * A phone or a tablet, which the signing app does not run on. An iPad calls itself a Mac,
 * so a "Mac" with a touch screen is one: no Mac has one.
 */
export function isHandheld({ userAgent, maxTouchPoints }: DeviceHints): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return true;
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
}
