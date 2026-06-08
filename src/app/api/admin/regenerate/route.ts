import { NextResponse } from "next/server";
import { verifyAdminPassword } from "@/lib/auth";
import { clearOverrides } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { password?: string };
  if (!verifyAdminPassword(body.password)) {
    return NextResponse.json({ error: "管理密码不正确" }, { status: 401 });
  }

  const storageMode = await clearOverrides();
  return NextResponse.json({ ok: true, storageMode });
}
