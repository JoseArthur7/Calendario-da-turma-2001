export type AppIdentity = {
  name: string; shortName: string; className: string;
  themeColor: string; backgroundColor: string; smallIcon: string; largeIcon: string;
};
export type AppManifest = {
  id: string; name: string; short_name: string; description: string;
  start_url: string; scope: string; display: string; background_color: string;
  theme_color: string; orientation: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};
export const MANIFEST_URL: string;
export function appIdentity(year2027: boolean): AppIdentity;
export function appManifest(year2027: boolean): AppManifest;
export function applyBrowserIdentity(document: Document, year2027: boolean): AppIdentity;
export function refreshManifestLink(document: Document): void;
