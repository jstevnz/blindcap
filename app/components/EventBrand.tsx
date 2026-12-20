export default function EventBrand({logoUrl,title,seriesId}:{logoUrl?:string|null;title:string;seriesId?:string|null}) {
 if(!logoUrl&&!seriesId)return null;
 const content=<>{logoUrl&&<img src={logoUrl} alt={`${title} logo`} />}<span>{title}</span></>;
 return seriesId ? <a className="event-brand" href={`/events?series=${encodeURIComponent(seriesId)}`} aria-label={`${title} series home`}>{content}</a> : <div className="event-brand" aria-label={`${title} event branding`}>{content}</div>;
}
