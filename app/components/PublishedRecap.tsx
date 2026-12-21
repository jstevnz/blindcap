export type PublishedRecapData={subject:string;html:string;publishedAt:string};
export default function PublishedRecap({recap,title}:{recap:PublishedRecapData;title:string}){
 return <details className="published-recap"><summary>Read the night’s recap</summary><h3>{recap.subject}</h3><p className="fine">Shared {new Date(recap.publishedAt).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'})}</p><iframe title={`${title} published recap`} sandbox="" srcDoc={recap.html} className="recap-email-preview"/></details>;
}
