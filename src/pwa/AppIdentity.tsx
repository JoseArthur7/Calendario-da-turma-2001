import { useEffect, useRef } from "react";
import { applyBrowserIdentity, refreshManifestLink } from "../../shared/app-identity.mjs";

export default function AppIdentity({ year2027, enabled }: { year2027: boolean; enabled: boolean }) {
  const previousYear = useRef<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    applyBrowserIdentity(document, year2027);
    if (year2027 && previousYear.current !== true) refreshManifestLink(document);
    previousYear.current = year2027;
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    const send = () => {
      void navigator.serviceWorker.ready.then(registration => {
        if (active) registration.active?.postMessage({ type: "CEAM_APP_IDENTITY", year2027 });
      });
    };
    send();
    navigator.serviceWorker.addEventListener("controllerchange", send);
    return () => { active = false; navigator.serviceWorker.removeEventListener("controllerchange", send); };
  }, [year2027, enabled]);
  return null;
}
