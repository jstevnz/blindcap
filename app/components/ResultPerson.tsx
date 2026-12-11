import Avatar from "./Avatar";

export default function ResultPerson({ name, fullName, avatarUrl }: { name: string; fullName?: string; avatarUrl?: string | null }) {
  return (
    <span className="result-person">
      <Avatar name={fullName ?? name} url={avatarUrl} />
      <span title={fullName}>{name}</span>
    </span>
  );
}
