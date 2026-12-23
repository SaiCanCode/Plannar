import React from "react";
import ReactDOM from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import App from "./App";
import "./index.css";
import "./components/reader/reader.css";
import { registerServiceWorker } from "@/lib/pwa";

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
