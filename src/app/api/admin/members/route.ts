import { NextResponse } from "next/server";
import { verifyAdminPassword } from "@/lib/auth";
import { normalizeMembers } from "@/lib/schedule";
import { updateMembers } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json()) as { password?: string; names?: string[] };
  if (!verifyAdminPassword(body.password)) {
    return NextResponse.json({ error: "管理密码不正确" }, { status: 401 });
  }

  const members = normalizeMembers(Array.isArray(body.names) ? body.names : []);
  if (members.length === 0) {
    return NextResponse.json({ error: "至少需要保留1名成员" }, { status: 400 });
  }

  const storageMode = await updateMembers(members);
  return NextResponse.json({ ok: true, members, storageMode });
}
