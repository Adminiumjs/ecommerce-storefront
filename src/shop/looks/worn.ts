/** The built-in skin the shop wears, for the slots' drawings and the hosts (`./index.ts` and `ShopApp` set it). */
import { createContext, useContext } from "react";

import type { SkinId } from "./ids.ts";

export const WornSkin = createContext<SkinId>("northline");

export const useWorn = (): SkinId => useContext(WornSkin);
