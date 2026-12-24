import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Camera, Palette, Sparkles, ShieldCheck, LogOut, Wind, Music, KeyRound } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ColorPicker } from "@/components/theme/ColorPicker";
import { ThemePresets } from "@/components/theme/ThemePresets";
import { CharacterPicker } from "@/components/theme/CharacterPicker";
import { PageTopBar, QuickThemeButton } from "@/components/layout/PageTopBar";
import { useUIStore } from "@/store";
import { cn } from "@/lib/utils";
import { THEME_SOUND_INFO, isThemeSoundId } from "@/lib/themeAudio";
import { successToast } from "@/lib/toasts";
import { haptic } from "@/lib/haptics";
import { GoogleCalendarConnect } from "@/components/settings/GoogleCalendarConnect";

type TabId = "colors" | "character" | "account";

/** Where the profile picture lives on this device. */
const AVATAR_KEY = "plannar-avatar";

function readAvatar(): string | null {
  try {
    return localStorage.getItem(AVATAR_KEY);
  } catch {
    return null;
  }
}

/** Downscale a picked image to a small square JPEG so localStorage stays tiny. */
function toSquareDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Couldn't process that image."));
        return;
      }
      const side = Math.min(img.width, img.height);
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file couldn't be read as an image."));
    };
    img.src = url;
  });
}

export function Settings() {
  const { logOut, user } = useAuth();
  const { theme, ambientMotion, setAmbientMotion, themeSound, setThemeSound } = useUIStore();
  const [activeTab, setActiveTab] = useState<TabId>("colors");
  const soundInfo = isThemeSoundId(theme) ? THEME_SOUND_INFO[theme] : null;

  /* Profile picture: stored on this device, downscaled to a 256px square. */
  const [avatar, setAvatar] = useState<string | null>(readAvatar);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFile = async (file: File | null) => {
    if (!file) return;
    setAvatarError(null);
    if (!file.type.startsWith("image/")) {
      setAvatarError("Choose an image file.");
      return;
    }
    setAvatarBusy(true);
    try {
      const dataUrl = await toSquareDataUrl(file);
      try {
        localStorage.setItem(AVATAR_KEY, dataUrl);
      } catch {
        setAvatarError("The photo is too large to store on this device.");
        return;
      }
      setAvatar(dataUrl);
      successToast("Profile picture updated.");
      haptic("success");
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : "Couldn't use that image.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = () => {
    try {
      localStorage.removeItem(AVATAR_KEY);
    } catch {
      // ignore
    }
    setAvatar(null);
    if (avatarInputRef.current) avatarInputRef.current.value = "";
    successToast("Profile picture removed.");
    haptic("light");
  };

  const avatarInitial = user?.email?.[0]?.toUpperCase() ?? "P";

  const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: "colors", label: "Colors", icon: Palette },
    { id: "character", label: "Character vibe", icon: Sparkles },
    { id: "account", label: "Account", icon: ShieldCheck },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <PageTopBar eyebrow="Make it yours" title="Settings">
        <QuickThemeButton />
      </PageTopBar>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-4 pt-5 sm:px-7 lg:px-10 lg:pt-7">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="seg mb-5 flex w-full sm:inline-flex sm:w-auto"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "seg-btn !h-10 flex-1 !px-4 sm:flex-none",
                activeTab === tab.id && "seg-btn-active"
              )}
            >
              <tab.icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {activeTab === "colors" && (
          <div className="stagger space-y-5">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Palette className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Preset themes</CardTitle>
                    <CardDescription>One click swaps every color on screen.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <ThemePresets />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Wind className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Background motion</CardTitle>
                    <CardDescription>
                      Every theme has its own living backdrop — pick a preset above and watch it change.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="panel flex items-center justify-between gap-4 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">Animated backdrop</div>
                    <div className="text-xs text-muted" role="status">
                      {ambientMotion
                        ? "On — a quiet scene drifts behind your pages."
                        : "Off — plain background, no motion."}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={ambientMotion}
                    aria-label="Background motion"
                    onClick={() => setAmbientMotion(!ambientMotion)}
                    className={cn("motion-switch", ambientMotion && "motion-switch-on")}
                  >
                    <span className="motion-switch-knob" />
                  </button>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Sakura petals · Cyber code rain · Night stars &amp; moon · Forest leaves &amp; fireflies ·
                  Lavender dream bubbles · Dune drifting sand · Sage leaves · Slate blueprint grid · Paper
                  dust motes. Automatically paused when your device asks for reduced motion.
                </p>
              </CardContent>
            </Card>

            {/* Theme sounds — every preset has its own soundscape */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Music className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Theme sounds</CardTitle>
                    <CardDescription>Every theme carries its own generative soundscape.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="panel flex items-center justify-between gap-4 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">
                      {soundInfo ? soundInfo.name : "Theme soundscape"}
                    </div>
                    <div className="text-xs text-muted" role="status">
                      {themeSound
                        ? soundInfo
                          ? `On — ${soundInfo.name} plays while this theme is active.`
                          : "On — each theme plays its own sound automatically."
                        : "Off — themes stay silent."}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={themeSound}
                    aria-label="Theme sounds"
                    onClick={() => {
                      setThemeSound(!themeSound);
                      haptic("tap");
                    }}
                    className={cn("motion-switch", themeSound && "motion-switch-on")}
                  >
                    <span className="motion-switch-knob" />
                  </button>
                </div>
                {soundInfo && (
                  <p className="mt-3 text-[11px] leading-relaxed text-muted">
                    <span className="font-medium text-ink">{soundInfo.name}:</span> {soundInfo.blurb} Picking
                    another theme starts its own sound right away.
                  </p>
                )}
                <p className="mt-2 text-[11px] leading-relaxed text-muted">
                  Paper Lanterns · Blue Hour · Jade Tea Garden · Dune Ambience · Moonlit Lullaby ·
                  Blossom Breeze · Neon Pulse · Woodland Morning · Lavender Music Box. Every soundscape
                  is synthesised live by PLANNAR — nothing is streamed or bundled — and pauses
                  automatically during reading focus.
                </p>
              </CardContent>
            </Card>

            {/* Google Calendar */}
            <GoogleCalendarConnect />

            <ColorPicker />
          </div>
        )}

        {activeTab === "character" && (
          <div className="stagger">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Character vibe</CardTitle>
                    <CardDescription>
                      Bring your favorite anime energy into PLANNAR. Pick a vibe — it sets the whole color mood.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <CharacterPicker />
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "account" && (
          <div className="stagger">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Account</CardTitle>
                    <CardDescription>Your data, your rules.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="panel flex items-center gap-4 p-4">
                  <div className="relative shrink-0">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt="Your profile"
                        className="h-16 w-16 rounded-full border border-border object-cover shadow-[0_6px_12px_-6px_rgba(0,0,0,0.35)]"
                      />
                    ) : (
                      <span className="icon-tile icon-tile-accent flex h-16 w-16 items-center justify-center rounded-full font-display text-xl font-bold">
                        {avatarInitial}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarBusy}
                      aria-label={avatar ? "Change profile picture" : "Add profile picture"}
                      title={avatar ? "Change photo" : "Add photo"}
                      className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/40 bg-accent text-white shadow-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-60"
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-ink">
                      {avatar ? "Profile picture" : "Add your picture"}
                    </div>
                    <div className="text-xs text-muted">
                      {avatarBusy
                        ? "Preparing your photo."
                        : avatar
                          ? "Tap the camera to change it."
                          : "Tap the camera to set a display picture."}
                    </div>
                    {avatarError && (
                      <p role="alert" className="mt-1 text-xs font-medium text-danger">
                        {avatarError}
                      </p>
                    )}
                    {avatar && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={handleRemoveAvatar}
                      >
                        Remove photo
                      </Button>
                    )}
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Choose a profile picture"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void handleAvatarFile(file);
                    }}
                  />
                </div>
              </CardContent>
              <CardFooter className="mt-5 flex-col items-stretch gap-2.5">
                <Link to="/reset-password" className="block">
                  <Button type="button" variant="soft" className="w-full">
                    <KeyRound className="h-4 w-4" /> Reset password
                  </Button>
                </Link>
                <Button variant="danger" onClick={logOut} className="w-full">
                  <LogOut className="h-4 w-4" /> Sign out
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
