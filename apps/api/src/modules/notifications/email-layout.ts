const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Plain, mobile-friendly email around an alert. Brand colours match the web tokens. */
export function renderEmail(a: { title: string; body: string; link: string | null }, webOrigin: string): { subject: string; text: string; html: string } {
  const url = a.link ? `${webOrigin}${a.link}` : webOrigin;
  const text = `${a.body}\n\nOpen Ready 2 Teach: ${url}\n\nYou can turn off email alerts in your account settings.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f7fb;font-family:Arial,Helvetica,sans-serif;color:#1d2433">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:12px;padding:28px">
<tr><td style="font-size:13px;font-weight:bold;letter-spacing:2px;color:#b7791f;text-transform:uppercase">Ready 2 Teach</td></tr>
<tr><td style="padding-top:12px;font-size:20px;font-weight:bold;color:#1a2b6d">${esc(a.title)}</td></tr>
<tr><td style="padding-top:10px;font-size:15px;line-height:1.5">${esc(a.body)}</td></tr>
<tr><td style="padding-top:20px"><a href="${esc(url)}" style="display:inline-block;background:#1a2b6d;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">Open Ready 2 Teach</a></td></tr>
<tr><td style="padding-top:24px;font-size:12px;color:#6b7280">You can turn off email alerts in your account settings.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: a.title, text, html };
}
