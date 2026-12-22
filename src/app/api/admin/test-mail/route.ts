import { adminGuard, fail, ok } from "@/lib/api";
import { sendMail } from "@/lib/mail";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Envoie un e-mail de test à l'adresse des alertes, pour vérifier la configuration SMTP. */
export async function POST(request: Request) {
  try {
    await adminGuard(request);
    const settings = await getSettings();
    const to = settings.notifyEmail || settings.email;
    const configured = Boolean(process.env.SMTP_URL);
    const sent = configured
      ? await sendMail(to, `Test d'alerte — ${settings.hotelName}`, "Si vous lisez ce message, les alertes de réservation arriveront bien à cette adresse.")
      : false;
    return ok({ configured, sent, to });
  } catch (error) {
    return fail(error);
  }
}
