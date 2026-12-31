import { useSyncExternalStore } from "react";

import { isHandheld } from "./dsc-device";

/* What a device is doesn't change while the page is open. */
const subscribe = () => () => {};
const onServer = () => false;
const onDevice = () => isHandheld(navigator);

/** Whether this is a phone or tablet; `false` until the browser can say. */
export function useIsHandheld(): boolean {
  return useSyncExternalStore(subscribe, onDevice, onServer);
}
