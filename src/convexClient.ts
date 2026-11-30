import { ConvexReactClient } from "convex/react";
import { IS_TEST_MODE } from "./control/environment";
const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
// A missing deployment must not crash the public calendar.
export const convexClient = !IS_TEST_MODE && url && /^https?:\/\//.test(url) ? new ConvexReactClient(url) : null;

