export type EmailBranding = {title:string;logo?:{filename:string;content:string;content_type:"image/png";content_id:string}};
export type EmailPresentation = {html:string;attachments?:NonNullable<EmailBranding["logo"]>[]};
export function escapeEmail(value:string){return value.replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));}
const paragraphStyle='margin:0 0 18px;line-height:1.7;font-size:16px;overflow-wrap:anywhere';
function inline(text:string):string{
 const plain=(value:string)=>escapeEmail(value).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
 let html='',offset=0;
 for(const match of text.matchAll(/https:\/\/blindcap\.net\/[^\s<>"']+/g)){
  const url=match[0].replace(/[.,;!)]+$/,'');
  html+=plain(text.slice(offset,match.index))+`<a href="${escapeEmail(url)}" style="color:#204e3f;word-break:break-word">${escapeEmail(url)}</a>`;
  offset=match.index!+url.length;
 }
 return html+plain(text.slice(offset));
}
function labeled(text:string){
 const match=text.match(/^([^:\n]{1,65}):\s+(.+)$/);
 if(match&&!/^https?$/i.test(match[1]))return `<strong>${inline(match[1])}:</strong> ${inline(match[2])}`;
 if(text.startsWith('Bourbon only for this event.'))return `<strong>Bourbon only for this event.</strong>${inline(text.slice('Bourbon only for this event.'.length))}`;
 return inline(text);
}
function heading(text:string){return text.length<=160&&(/[A-Z]/.test(text)&&text===text.toUpperCase()&&!text.includes('https://')||['Happy Hour','Credit Card Roulette','The reigning Swill','Dinner & thank-yous','The ride','Back at the bar','Other stories & quotes'].includes(text));}
function actionLink(line:string){
 if(!/^https:\/\/blindcap\.net\/[^\s<>"']+$/.test(line))return null;
 const label=line.includes('pourSheet=')?'Open private pour sheets':line.includes('/welcome')?'Open your event invitation':line.includes('/host')?'Review hosting invitation':line.includes('/register')?'Create your BlindCap profile':line.includes('/join')?'Join the tasting':line.includes('/events?')?'View event & series history':'Open BlindCap';
 return `<p style="margin:8px 0 24px"><a href="${escapeEmail(line)}" style="display:inline-block;padding:14px 22px;background:#173f32;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:700;font-size:16px;line-height:1.4">${label} →</a></p>`;
}
function linesBody(lines:string[],section=false):string{
 let html='';
 for(let i=0;i<lines.length;){
  const line=lines[i].trim(),bullet=line.match(/^(?:[-•]\s+|\d+[.)]\s+)(.+)$/);
  if(bullet){const ordered=/^\d+[.)]/.test(line),tag=ordered?'ol':'ul',items:string[]=[];while(i<lines.length){const found=lines[i].trim().match(ordered?/^\d+[.)]\s+(.+)$/:/^[-•]\s+(.+)$/);if(!found)break;items.push(`<li style="padding-left:2px;margin:0 0 10px;line-height:1.65">${labeled(found[1])}</li>`);i++;}html+=`<${tag} style="margin:0 0 22px;padding-left:24px;font-size:16px">${items.join('')}</${tag}>`;continue;}
  const link=actionLink(line);if(link){html+=link;i++;continue;}
  const normal:string[]=[];while(i<lines.length&&!/^(?:[-•]\s+|\d+[.)]\s+)/.test(lines[i].trim())&&!actionLink(lines[i].trim()))normal.push(lines[i++].trim());
  if(section&&normal.length>1)html+=`<ul style="margin:0 0 22px;padding-left:24px;font-size:16px">${normal.map(value=>`<li style="margin-bottom:10px;line-height:1.65">${labeled(value)}</li>`).join('')}</ul>`;
  else html+=`<p style="${paragraphStyle}">${normal.map(labeled).join('<br>')}</p>`;
 }
 return html;
}
// A small plain-text formatter, not an HTML/Markdown interpreter. All supplied content is escaped.
export function emailBody(text:string){return text.replace(/\r\n?/g,'\n').split(/\n\s*\n/).filter(p=>p.trim()).map(part=>{
 const lines=part.trim().split('\n');
 if(heading(lines[0])){const title=lines.shift()!;return `<h2 style="font-size:16px;line-height:1.4;margin:28px 0 14px;color:#173f32;letter-spacing:.04em"><strong>${escapeEmail(title)}</strong></h2>${linesBody(lines,true)}`;}
 if(/^(When|Where|Date|Time|Bottle drop-off):/.test(lines[0]))return `<table role="presentation" style="width:100%;border-collapse:collapse;margin:8px 0 24px;background:#edf5f0;border-radius:10px"><tr><td style="padding:18px">${lines.map(value=>`<p style="margin:0 0 10px;line-height:1.6;font-size:16px">${labeled(value)}</p>`).join('')}</td></tr></table>`;
 return linesBody(lines);
 }).join('');}
export function emailPresentation(text:string,branding?:EmailBranding):EmailPresentation {
 const bodyText=text.replace(/\n\nBlindcap(?:\nTrust your taste\.)?\s*$/i,'');
 return {html:`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:24px 12px;background:#f6f1e7;color:#203e34;font-family:Arial,sans-serif"><div style="max-width:560px;margin:auto;padding:24px;background:#fffdf8;border-radius:16px">${branding?.logo?`<img src="cid:${escapeEmail(branding.logo.content_id)}" alt="${escapeEmail(branding.title)} logo" width="140" style="display:block;max-width:140px;max-height:140px;object-fit:contain;margin:0 auto 22px">`:''}${branding?`<h1 style="font-size:26px;line-height:1.3;margin:0 0 24px">${escapeEmail(branding.title)}</h1>`:''}${emailBody(bodyText)}<p style="margin:26px 0 0;color:#68736b;font-size:12px">BlindCap</p></div></body></html>`,...(branding?.logo?{attachments:[branding.logo]}:{})};
}
