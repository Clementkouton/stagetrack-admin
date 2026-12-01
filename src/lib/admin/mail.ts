import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envoi d'e-mails transactionnels via Gmail SMTP (Nodemailer).
 * Si les identifiants GMAIL_USER / GMAIL_APP_PASSWORD ne sont pas
 * configurés (prévisualisation, sandbox), l'envoi est *simulé* :
 * la réponse indique simulated = true pour un retour honnête à l'UI.
 */

const globalForMail = globalThis as unknown as { adminTransporter: Transporter | undefined };

function getTransporter(): Transporter | null {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass || pass.length < 8 || pass === "xxxxxxxxxxxxxxxx") return null;
  if (globalForMail.adminTransporter) return globalForMail.adminTransporter;
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  globalForMail.adminTransporter = transporter;
  return transporter;
}

export function isMailConfigured(): boolean {
  return getTransporter() !== null;
}

export type MailResult = {
  sent: boolean;
  simulated: boolean;
  error?: string;
};

export async function sendAdminMail(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
}): Promise<MailResult> {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[MAIL SIMULÉ] → ${params.to} | ${params.subject}`);
    return { sent: false, simulated: true };
  }
  try {
    await transporter.sendMail({
      from: `"StageTrack — Supervision" <${process.env.GMAIL_USER}>`,
      to: params.to,
      subject: params.subject,
      text: params.text ?? params.html.replace(/<[^>]+>/g, " "),
      html: buildEmailShell(params.subject, params.html),
    });
    return { sent: true, simulated: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur SMTP inconnue";
    console.error("[MAIL] Échec d'envoi :", message);
    return { sent: false, simulated: false, error: message };
  }
}

/** Coquille e-mail institutionnelle (bleu marine StageTrack). */
function buildEmailShell(subject: string, innerHtml: string): string {
  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
    <div style="background:#0B3B70;color:#ffffff;padding:24px 32px">
      <div style="font-size:18px;font-weight:bold;letter-spacing:0.5px">StageTrack</div>
      <div style="font-size:12px;color:#D9F2B4;margin-top:4px">Centre de Supervision &amp; Gouvernance — République du Bénin</div>
    </div>
    <div style="padding:28px 32px;color:#0f172a;font-size:14px;line-height:1.6">
      <h2 style="margin:0 0 16px;font-size:17px;color:#0B3B70">${subject}</h2>
      ${innerHtml}
    </div>
    <div style="background:#F8FAFC;padding:16px 32px;color:#64748b;font-size:11px;border-top:1px solid #e2e8f0">
      Message automatique de la plateforme StageTrack — ne pas répondre directement à cet e-mail.
    </div>
  </div>`;
}

/** Vérification SMTP pour le health check (timeout 5 s). */
export async function verifySmtpStatus(): Promise<{ configured: boolean; ok: boolean; latencyMs: number | null }> {
  const transporter = getTransporter();
  if (!transporter) return { configured: false, ok: false, latencyMs: null };
  const start = performance.now();
  try {
    const withTimeout = Promise.race([
      transporter.verify(),
      new Promise<false>((resolve) => setTimeout(() => resolve(false), 5000)),
    ]);
    const ok = await withTimeout;
    return { configured: true, ok: ok === true, latencyMs: Math.round(performance.now() - start) };
  } catch {
    return { configured: true, ok: false, latencyMs: Math.round(performance.now() - start) };
  }
}
