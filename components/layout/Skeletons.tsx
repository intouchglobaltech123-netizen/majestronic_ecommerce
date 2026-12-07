// Placeholders shown instantly while the next page loads.
export function GridSkeleton({ page = "catalog" }: { page?: string }) {
  return (
    <div className="page light" data-page={page}>
      <div className="wrap pagepad">
        <div className="mz-skel" style={{ height: 18, width: 180 }} />
        <div className="mz-skel" style={{ height: 56, marginTop: 18 }} />
        <div className="mz-skel-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="mz-skel mz-skel-card" />)}</div>
      </div>
    </div>
  );
}

export function ProductSkeleton() {
  return (
    <div className="page light" data-page="product">
      <div className="wrap pagepad">
        <div className="mz-skel" style={{ height: 18, width: 260 }} />
        <div className="mz-skel-pd">
          <div className="mz-skel" style={{ aspectRatio: "1 / 1" }} />
          <div>
            <div className="mz-skel" style={{ height: 16, width: 120 }} />
            <div className="mz-skel" style={{ height: 70, marginTop: 14 }} />
            <div className="mz-skel" style={{ height: 34, width: 200, marginTop: 18 }} />
            <div className="mz-skel" style={{ height: 52, marginTop: 28 }} />
            <div className="mz-skel" style={{ height: 52, marginTop: 12 }} />
            <div className="mz-skel" style={{ height: 160, marginTop: 28 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function BlockSkeleton() {
  return (
    <div className="page light" data-page="account">
      <div className="wrap pagepad">
        <div className="mz-skel" style={{ height: 18, width: 220 }} />
        <div className="mz-skel" style={{ height: 44, width: 300, marginTop: 18 }} />
        <div className="mz-skel" style={{ height: 160, marginTop: 22 }} />
        <div className="mz-skel" style={{ height: 160, marginTop: 14 }} />
      </div>
    </div>
  );
}
