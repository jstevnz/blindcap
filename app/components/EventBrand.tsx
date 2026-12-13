export default function EventBrand({logoUrl,title}:{logoUrl?:string|null;title:string}) {
 if(!logoUrl)return null;
 return <div className="event-brand" aria-label={`${title} event branding`}><img src={logoUrl} alt={`${title} logo`} /><span>{title}</span></div>;
}
