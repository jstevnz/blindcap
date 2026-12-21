export default function SeriesStory({story}:{story?:string}){
 const paragraphs=story?.trim().split(/\n\s*\n/).filter(Boolean)??[];
 if(!paragraphs.length)return null;
 return <section className="series-card series-origin" id="series-event-history" aria-labelledby="series-origin-title"><p className="eyebrow">EVENT HISTORY</p><h2 id="series-origin-title">How it all started</h2><div className="series-origin-copy">{paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div></section>;
}
