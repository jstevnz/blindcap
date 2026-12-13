export type EmailBranding = {title:string;logo?:{filename:string;content:string;content_type:"image/png";content_id:string}};
export type EmailPresentation = {html:string;attachments?:NonNullable<EmailBranding["logo"]>[]};
export function escapeEmail(value:string){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));}
export function emailPresentation(text:string,branding?:EmailBranding):EmailPresentation {
 const paragraphs=text.split(/\n\n+/).map(part=>`<p style="margin:0 0 18px;line-height:1.6">${escapeEmail(part).replace(/https:\/\/blindcap\.net\/[^\s<]+/g,url=>`<a href="${url}" style="color:#204e3f">${url}</a>`).replace(/\n/g,"<br>")}</p>`).join("");
 return {html:`<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f6f1e7;color:#203e34;font-family:Arial,sans-serif"><div style="max-width:560px;margin:auto;padding:28px;background:#fffdf8;border-radius:16px">${branding?.logo?`<img src="cid:${escapeEmail(branding.logo.content_id)}" alt="${escapeEmail(branding.title)} logo" width="140" style="display:block;max-width:140px;max-height:140px;object-fit:contain;margin:0 auto 22px">`:""}${branding?`<h1 style="font-size:24px;line-height:1.3;margin:0 0 24px">${escapeEmail(branding.title)}</h1>`:""}${paragraphs}</div></body></html>`,...(branding?.logo?{attachments:[branding.logo]}:{})};
}
