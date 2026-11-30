import { createRoot } from "react-dom/client";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { convexClient } from "./convexClient";
import "./index.css";
import App from "./App";
import { registerSW } from "./registerSW";
import { requestNotificationPermission, setupForegroundNotifications } from "./firebase";
import { IS_TEST_MODE } from "./control/environment";
if (IS_TEST_MODE) document.title = "TESTE · Calendário CEAM";

createRoot(document.getElementById("root")!).render(
  convexClient ? <ConvexAuthProvider client={convexClient}><App /></ConvexAuthProvider> : <App />,
);

// Register PWA service worker
if (!IS_TEST_MODE) registerSW().then(() => {
  // After SW is ready, ask for notification permission
  requestNotificationPermission().then((token) => {
    if (token) {
      console.log("Notificações ativadas!");
      setupForegroundNotifications();
    }
  });
});

