import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Palette, Sparkles, ShieldCheck, LogOut, Database, Wind, Music, Bell, Download } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ColorPicker } from "@/components/theme/ColorPicker";
import { ThemePresets } from "@/components/theme/ThemePresets";
import { CharacterPicker } from "@/components/theme/CharacterPicker";
import { PageTopBar, AppFooter, QuickThemeButton } from "@/components/layout/PageTopBar";
import { useUIStore } from "@/store";
import { themeAudio } from "@/lib/themeAudio";
import { cn } from "@/lib/utils";
import { notifications } from "@/lib/notifications";
import { GoogleCalendarConnect } from "@/components/settings/GoogleCalendarConnect";
import { isStandalone, promptInstall, subscribeInstallAvailability } from "@/lib/pwa";

type TabId = "colors" | "character" | "account";

const INFO_ROWS = [
  {
    title: "Data privacy",
    description: "Only you can read your journal",
    value: "Private",
  },
  {
    title: "AI training",
    description: "We never train on your data",
    value: "Off",
  },
  {
    title: "Payments",
    description: "None. This is free for you.",
    value: "Free",
  },
];

export function Settings() {
  const { logOut } = useAuth();
  const { ambientMotion, setAmbientMotion, themeSound, setThemeSound } = useUIStore();
  const [activeTab, setActiveTab] = useState<TabId>("colors");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>("default");
  const [installAvailable, setInstallAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    return subscribeInstallAvailability(setInstallAvailable);
  }, []);

  useEffect(() => {
    const enabled = localStorage.getItem("plannar-notifications-enabled") === "1";
    setNotificationsEnabled(enabled);
    setNotifPermission(
      typeof Notification !== "undefined" ? Notification.permission : "denied"
    );
  }, []);

  const handleEnableNotifications = async () => {
    const ok = await notifications.requestPermission();
    setNotifPermission(notifications.getPermission());
    if (ok) {
      setNotificationsEnabled(true);
      notifications.enable(true);
    }
  };

  const handleTestNotification = async () => {
    await notifications.now("Hello from PLANNAR", "Reminders are working.");
  };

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

            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Music className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Theme sounds</CardTitle>
                    <CardDescription>Some themes come with their own quiet soundscape.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="panel flex items-center justify-between gap-4 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">Dune ambience</div>
                    <div className="text-xs text-muted" role="status">
                      {themeSound
                        ? "On — Dune hums softly while its theme is active."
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
                      themeAudio.setEnabled(!themeSound);
                    }}
                    className={cn("motion-switch", themeSound && "motion-switch-on")}
                  >
                    <span className="motion-switch-knob" />
                  </button>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Picking the Dune theme starts a desert soundscape — low drones, wind over sand and a
                  slow melody, inspired by the 2021 Dune films. It is synthesised live by PLANNAR; the
                  official Hans Zimmer soundtrack is copyrighted, so the real thing is never bundled or
                  streamed. Paused automatically during reading focus.
                </p>
              </CardContent>
            </Card>

            {/* Notifications */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Reminders &amp; notifications</CardTitle>
                    <CardDescription>
                      Pop-up reminders for tasks and time blocks, even when the
                      tab is hidden.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="panel flex items-center justify-between gap-4 p-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink">Enable reminders</div>
                    <div className="text-xs text-muted">
                      {notifPermission === "granted"
                        ? notificationsEnabled
                          ? "On — you'll get pop-up reminders."
                          : "Off — turn the switch on to receive reminders."
                        : notifPermission === "denied"
                        ? "Denied by the browser — enable in site settings."
                        : "Not yet granted."}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {notifPermission !== "granted" ? (
                      <Button size="sm" onClick={handleEnableNotifications}>
                        Grant permission
                      </Button>
                    ) : (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={notificationsEnabled}
                        onClick={() => {
                          setNotificationsEnabled(!notificationsEnabled);
                          notifications.enable(!notificationsEnabled);
                        }}
                        className={cn(
                          "motion-switch",
                          notificationsEnabled && "motion-switch-on"
                        )}
                      >
                        <span className="motion-switch-knob" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={
                      notifPermission !== "granted" || !notificationsEnabled
                    }
                    onClick={handleTestNotification}
                  >
                    <Bell className="h-4 w-4" /> Test reminder
                  </Button>
                  <p className="text-xs text-muted">
                    Reminders fire while PLANNAR is open. Install it as a PWA
                    for the best experience.
                  </p>
                </div>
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
                    <CardDescription>Your data, your rules. No payments, no subscriptions.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {INFO_ROWS.map((row) => (
                  <div key={row.title} className="panel flex items-center justify-between gap-4 p-3.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-ink">{row.title}</div>
                      <div className="text-xs text-muted">{row.description}</div>
                    </div>
                    <span className="badge badge-success">{row.value}</span>
                  </div>
                ))}
              </CardContent>
              <CardFooter className="mt-5">
                <Button variant="danger" onClick={logOut} className="w-full">
                  <LogOut className="h-4 w-4" /> Sign out
                </Button>
              </CardFooter>
            </Card>

            {/* Install as an app (PWA) */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="icon-tile icon-tile-soft">
                    <Download className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle>Install PLANNAR</CardTitle>
                    <CardDescription>
                      Add PLANNAR to your home screen — it opens full screen, like an app.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {installed ? (
                  <div className="panel tint-success tint-success-border-soft rounded-xl p-3.5 text-xs font-medium text-success">
                    You're running the installed app — offline shell ready, reminders included.
                  </div>
                ) : (
                  <>
                    {installAvailable && (
                      <Button
                        size="sm"
                        onClick={async () => {
                          const outcome = await promptInstall();
                          if (outcome === "accepted") setInstalled(true);
                        }}
                      >
                        <Download className="h-4 w-4" /> Install app
                      </Button>
                    )}
                    <div className="panel space-y-1.5 p-3.5 text-xs leading-relaxed text-muted">
                      <p>
                        <span className="font-semibold text-ink">Android (Chrome):</span> menu ⋮ →
                        Install app / Add to Home screen.
                      </p>
                      <p>
                        <span className="font-semibold text-ink">iPhone (Safari):</span> Share →
                        Add to Home Screen.
                      </p>
                      <p>
                        <span className="font-semibold text-ink">Desktop:</span> the install icon
                        appears in the address bar.
                      </p>
                      <p className="text-[11px]">
                        The one-tap install appears over HTTPS — localhost or your deployed URL.
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <Database className="h-3.5 w-3.5" />
              Synced securely with your private Supabase space.
            </p>
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
