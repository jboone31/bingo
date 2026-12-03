import type { ReactNode } from "react";
import { ServerClockProvider } from "@/components/realtime/ServerClockProvider";

export const dynamic = "force-dynamic";

/**
 * The big screen's frame: no app header or league navigation, always dark, filling
 * the window. Server time is provided here, as the signed-in shell does elsewhere.
 */
export default function ScreenLayout({ children }: { children: ReactNode }) {
  return (
    <ServerClockProvider>
      <div data-theme="dark">{children}</div>
    </ServerClockProvider>
  );
}
