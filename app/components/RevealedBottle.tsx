import Avatar from "./Avatar";

export default function RevealedBottle({ cup, bottle, person }: {
  cup?: number; bottle: string; person?: { name: string; avatarUrl?: string | null; fullName?:string };
}) {
  return <div className={`revealed-bottle${person ? " has-person" : ""}`}>
    {person && <Avatar name={person.fullName ?? person.name} url={person.avatarUrl} />}
    <div className="revealed-bottle-text">
      {cup !== undefined && <span className="revealed-cup">Cup {cup}</span>}
      <strong className="revealed-bottle-name">{bottle}</strong>
      {person && <span className="revealed-owner-name">{person.fullName ?? person.name}</span>}
    </div>
  </div>;
}
