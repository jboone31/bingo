"use client";
import { useEffect } from "react";

interface Sentinel {
  release(): Promise<void>;
}
interface WakeLockApi {
  request(type: "screen"): Promise<Sentinel>;
}

/**
 * Keep the display awake while this page is visible, where the browser allows it.
 * Needs a secure context (https); elsewhere it does nothing. Taken again whenever the
 * tab becomes visible, released on unmount. Errors are ignored.
 */
export function useWakeLock(): void {
  useEffect(() => {
    const api = (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock;
    if (!api) return;
    let sentinel: Sentinel | null = null;
    let stopped = false;
    const take = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const lock = await api.request("screen");
        if (stopped) void lock.release();
        else sentinel = lock;
      } catch {
        // Not allowed (insecure context, battery saver): the display's own setting applies.
      }
    };
    void take();
    const onVisible = () => void take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);
}
