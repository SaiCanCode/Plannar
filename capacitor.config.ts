import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor configuration — wraps the built Vite app (dist/) as a native
 * Android / iOS shell. The PWA build stays the single source of truth:
 * `npm run build` then `npx cap sync` copies dist/ into the native projects.
 */
const config: CapacitorConfig = {
  appId: "com.plannar.app",
  appName: "PLANNAR",
  webDir: "dist",
  backgroundColor: "#FAF9F6",
  server: {
    androidScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: "#FAF9F6",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#FAF9F6",
      overlaysWebView: false,
    },
  },
};

export default config;
