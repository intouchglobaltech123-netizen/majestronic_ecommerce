import Link from "next/link";

const DOCNAV: [string, string][] = [
  ["/contact", "Contact Information"], ["/policies/privacy", "Privacy Policy"], ["/policies/refund", "Refund Policy"],
  ["/policies/shipping", "Shipping Policy"], ["/policies/terms", "Terms of Service"],
];

export function DocNav({ cur }: { cur: string }) {
  return <aside className="docnav">{DOCNAV.map(([h, l]) => <Link key={h} href={h} className={h === cur ? "on" : ""}>{l}</Link>)}</aside>;
}
