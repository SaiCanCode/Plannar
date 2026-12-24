/* Builds the installable Android APK for PLANNAR.
 *
 *   1. vite build              -> dist/ (the PWA assets)
 *   2. cap sync android        -> copies dist/ + plugins into android/
 *   3. gradlew assembleDebug   -> android/app/build/outputs/apk/debug/app-debug.apk
 *      (or `--release` -> assembleRelease, signed with the release keystore in
 *      android/keystore.properties + android/keystore/plannar-release.keystore)
 *   4. copies the APK to ./PLANNAR-<version>-android-<variant>.apk and prints
 *      its SHA-256 so the file can be checked after transfer.
 *
 *   node scripts/build-apk.cjs            # debug APK (same key as old builds)
 *   node scripts/build-apk.cjs --release  # signed release APK for sharing
 *
 * The app version is read from ./VERSION at the repo root so the Android
 * versionName, integer versionCode and APK filename always match. Bump that
 * one file (e.g. 1.0.05) for the next release build.
 *
 * Requires the Android SDK (ANDROID_HOME or android/local.properties) and a
 * JDK 21+ (Capacitor 9 compiles with Java 21). If JAVA_HOME points at an older
 * JDK, common JDK 21 install locations such as ~/.jdks/temurin-21 are probed.
 */
const { execSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const ANDROID = path.join(ROOT, "android");
const isWin = process.platform === "win32";
const isRelease = process.argv.includes("--release");

if (isRelease && !fs.existsSync(path.join(ANDROID, "keystore.properties"))) {
  console.error(
    "Release signing is not configured. Expected android/keystore.properties and\n" +
      "android/keystore/plannar-release.keystore (both gitignored)."
  );
  process.exit(1);
}

const appVersion = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
if (!/^\d+\.\d+\.\d+$/.test(appVersion)) {
  console.error(`Invalid VERSION "${appVersion}" - expected three numbers like 1.0.04.`);
  process.exit(1);
}
const [major, minor, patch] = appVersion.split(".").map(Number);
const versionCode = major * 10000 + minor * 100 + patch;
const variant = isRelease ? "release" : "debug";
const apkName = `PLANNAR-${appVersion}-android-${variant}.apk`;

function run(cmd, cwd, env) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit", env: env || process.env, shell: true });
}

function javaMajor(home) {
  try {
    const release = fs.readFileSync(path.join(home, "release"), "utf8");
    const version = /JAVA_VERSION="([^"]+)"/.exec(release)?.[1] ?? "";
    const major = parseInt(version.split(".")[0] === "1" ? version.split(".")[1] : version.split(".")[0], 10);
    return Number.isFinite(major) ? major : 0;
  } catch {
    return 0;
  }
}

function findJava21Home() {
  const candidates = [
    process.env.JAVA_HOME,
    path.join(os.homedir(), ".jdks", "temurin-21"),
    path.join(os.homedir(), ".jdks", "temurin-21.0.5+11"),
  ].filter(Boolean);

  // Also look for any ~/.jdks/* directory whose release file is Java 21+.
  try {
    const jdks = path.join(os.homedir(), ".jdks");
    if (fs.existsSync(jdks)) {
      for (const entry of fs.readdirSync(jdks)) {
        candidates.push(path.join(jdks, entry));
      }
    }
  } catch {
    // ignore
  }

  const exe = isWin ? "bin\\java.exe" : "bin/java";
  for (const home of candidates) {
    if (fs.existsSync(path.join(home, exe)) && javaMajor(home) >= 21) return home;
  }
  return null;
}

const javaHome = findJava21Home();
if (!javaHome) {
  console.error(
    "No JDK 21+ found. Capacitor 9 needs Java 21 to build Android.\n" +
      "Install Temurin 21 (e.g. into %USERPROFILE%\\.jdks\\temurin-21) or set JAVA_HOME to a JDK 21+."
  );
  process.exit(1);
}
const env = { ...process.env, JAVA_HOME: javaHome, PATH: `${path.join(javaHome, "bin")}${path.delimiter}${process.env.PATH ?? ""}` };
console.log(`Using JAVA_HOME=${javaHome}`);
console.log(`Building PLANNAR ${appVersion} ${variant} (Android versionCode ${versionCode})`);

// 1. Web build
run("npm run build", ROOT, env);

// 2. Copy the fresh dist/ into the Android project (+ plugins/config)
run("npx cap sync android", ROOT, env);

// 3. Gradle APK
const gradleTask = isRelease ? "assembleRelease" : "assembleDebug";
run(
  isWin
    ? `gradlew.bat ${gradleTask} --console=plain`
    : `./gradlew ${gradleTask} --console=plain`,
  ANDROID,
  env
);

// 4. Copy out for easy sharing
const apk = path.join(ANDROID, "app", "build", "outputs", "apk", variant, `app-${variant}.apk`);
if (!fs.existsSync(apk)) {
  console.error(`APK not found at ${apk}`);
  process.exit(1);
}
const out = path.join(ROOT, apkName);
fs.copyFileSync(apk, out);
const mb = (fs.statSync(out).size / (1024 * 1024)).toFixed(1);
const sha256 = crypto.createHash("sha256").update(fs.readFileSync(out)).digest("hex").toUpperCase();
console.log(`\nAPK ready: ${out} (${mb} MB)`);
console.log(`Version: ${appVersion} (versionCode ${versionCode})`);
console.log(`SHA-256: ${sha256}`);
console.log(`Install: transfer ${apkName} to your Android phone and open it, or run \`adb install ${apkName}\`.`);
