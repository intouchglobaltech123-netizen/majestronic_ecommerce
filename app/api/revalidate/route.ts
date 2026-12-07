import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import crypto from "node:crypto";

// Called by the backend after products, prices or stock change, so cached store pages refresh.
export async function POST(req: NextRequest) {
  const want = process.env.REVALIDATE_SECRET ?? "";
  const got = req.headers.get("x-revalidate-secret") ?? "";
  if (!want || got.length !== want.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want)))
    return NextResponse.json({ ok: false }, { status: 401 });
  revalidateTag("catalog", "max");
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
