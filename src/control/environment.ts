// This flag is set only by npm run test:site. A production URL cannot enable it.
export const IS_TEST_MODE = import.meta.env.MODE === "sandbox";
// Only the comparison controls and demonstration data require an isolated build.
export const IS_DESIGN_PREVIEW = IS_TEST_MODE && import.meta.env.VITE_DESIGN_PREVIEW === "1";

