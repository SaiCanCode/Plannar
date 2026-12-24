import React from "react";
import ReactDOM from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import App from "./App";
import "./index.css";
import "./components/reader/reader.css";
import { registerServiceWorker } from "@/lib/pwa";
import { initialAuthUrl } from "@/lib/passwordReset";

/* Recovery links normally land on /reset-password. If Supabase fell back to
   the Site URL (for example a redirect that isn't allow-listed), keep the
   search + auth hash and route the app to the reset screen before mounting. */
if (
  initialAuthUrl.isRecovery &&
  window.location.pathname.replace(/\/+$/, "") !== "/reset-password"
) {
  window.history.replaceState(
    null,
    "",
    `/reset-password${window.location.search}${window.location.hash}`
  );
}

/* Native Capacitor shell: mark the root so CSS can pad around the status bar
   and gesture bar (Capacitor 9 injects env(safe-area-inset-*) on Android). */
if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add("native-app");
}

registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
