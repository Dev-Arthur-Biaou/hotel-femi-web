import { adminGuard, fail, ok, readJson } from "@/lib/api";
import { getSettings, saveSettings } from "@/lib/settings";
import type { SettingsDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await adminGuard(request);
    return ok({ settings: await getSettings() });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    await adminGuard(request);
    return ok({ settings: await saveSettings(await readJson<Partial<SettingsDTO>>(request)) });
  } catch (error) {
    return fail(error);
  }
}
