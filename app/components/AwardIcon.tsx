import {seriesAwardArtwork,type AwardArtworkVariant} from "@/lib/award-art";
export default function AwardIcon({kind,seriesId,variant="compact"}:{kind:"winner"|"swill"|"pepsi-miss";seriesId?:string|null;variant?:AwardArtworkVariant}) {
  const artwork=kind==="winner"||kind==="swill"?seriesAwardArtwork(kind,seriesId,variant):null;
  if(artwork)return <img className={`cabinet-icon yorktown-award-icon yorktown-${kind==="winner"?"tumbler":"swill"}-icon${variant==="detailed"?" yorktown-award-detailed":""}`} src={artwork.svg} alt={artwork.alt} width={variant==="detailed"?320:96} height={variant==="detailed"?400:112} decoding="async"/>;
  if(kind === "pepsi-miss")return <svg className="cabinet-icon" viewBox="0 0 80 80" role="img" aria-label="Pepsi can crossed out with a red circle and slash">
    <rect x="23" y="12" width="34" height="57" rx="7" fill="#1455a0" stroke="#123b6d" strokeWidth="2" />
    <ellipse cx="40" cy="13" rx="16" ry="4" fill="#c9d1db" stroke="#66798e" strokeWidth="2" />
    <ellipse cx="40" cy="14" rx="6" ry="1.5" fill="#71849a" />
    <path d="M27 65q13 5 26 0" fill="none" stroke="#d6e0ec" strokeWidth="2" />
    <circle cx="40" cy="36" r="12" fill="white" />
    <path d="M28 35a12 12 0 0 1 24 0q-10-5-24 0" fill="#e5353e" />
    <path d="M28 39q14 4 24-1a12 12 0 0 1-24 1" fill="#1663b2" />
    <text x="40" y="57" textAnchor="middle" fill="white" fontSize="7" fontWeight="700" fontFamily="Arial, sans-serif">PEPSI</text>
    <circle cx="40" cy="40" r="33" fill="none" stroke="#d32f36" strokeWidth="5" />
    <path d="M17 17 63 63" stroke="#d32f36" strokeWidth="5" strokeLinecap="round" />
  </svg>;
  return <svg className="cabinet-icon" viewBox="0 0 80 80" role="img" aria-label={kind === "winner" ? "Gold trophy" : "Bronze medal with ribbon"}>
    {kind === "winner" ? <>
      <path d="M25 14h30v19c0 13-7 21-15 21S25 46 25 33z" fill="#d3a344" stroke="#8c6420" strokeWidth="3" />
      <path d="M25 19H14v9c0 12 8 17 16 17M55 19h11v9c0 12-8 17-16 17" fill="none" stroke="#b48a36" strokeWidth="5" />
      <path d="M40 53v12M28 68h24" stroke="#8c6420" strokeWidth="5" strokeLinecap="round" />
      <path d="m40 23 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff0bf" />
    </> : <>
      <path d="m23 9 8 31 14-5-7-26z" fill="#254d44" /><path d="m57 9-8 31-14-5 7-26z" fill="#427368" />
      <circle cx="40" cy="50" r="22" fill="#bd824e" stroke="#82512d" strokeWidth="3" /><circle cx="40" cy="50" r="16" fill="none" stroke="#e5b483" strokeWidth="2" />
      <path d="m40 37 4 8 9 1-7 7 2 9-8-4-8 4 2-9-7-7 9-1z" fill="#f2cca0" />
    </>}
  </svg>;
}
