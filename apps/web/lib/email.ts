/**
 * Magic-link e-mail. Production sends through Resend (api.resend.com; the key comes from RESEND_API_KEY or the
 * deployment's proxy). Outside production nothing is sent and the link is returned to the caller.
 */
export async function sendMagicLink(to: string, link: string): Promise<{ sent: boolean; reason?: string }> {
  const from = process.env.RESEND_FROM;
  if (process.env.NODE_ENV !== "production" || !from) return { sent: false, reason: "not in production or RESEND_FROM unset" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", ...(process.env.RESEND_API_KEY ? { authorization: `Bearer ${process.env.RESEND_API_KEY}` } : {}) },
    body: JSON.stringify({ from, to, subject: "Your BrandBrain sign-in link", text: `Open this link to sign in (valid 15 minutes):\n\n${link}\n\nIf you did not ask for it, ignore this e-mail.` }),
  });
  if (!res.ok) return { sent: false, reason: `resend ${res.status}` };
  return { sent: true };
}
