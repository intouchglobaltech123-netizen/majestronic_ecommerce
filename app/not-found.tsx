import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page light" data-page="notfound">
      <div className="wrap pagepad narrow"><div className="placed card nf">
        <div className="tick" style={{ background: "#2B2B2B" }}>?</div>
        <h1>Page not found</h1>
        <p>The product or page you were looking for is not here. It may have moved, or the link may be wrong.</p>
        <div className="pl-btns"><Link className="abtn" href="/shop">Browse all products</Link><Link className="obtn" href="/">Go to home</Link></div>
      </div></div>
    </div>
  );
}
