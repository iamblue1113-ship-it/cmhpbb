import { NextResponse } from "next/server";
import { verifyAdminPassword } from "@/lib/auth";
import { readState, updateOverrides } from "@/lib/store";
import type { ScheduleOverride, WeekType } from "@/lib/types";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    password?: string;
    date?: string;
    memberId?: string;
    remove?: boolean;
    weekType?: WeekType;
  };
  if (!verifyAdminPassword(body.password)) {
    return NextResponse.json({ error: "管理密码不正确" }, { status: 401 });
  }

  if (typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    return NextResponse.json({ error: "日期格式不正确" }, { status: 400 });
  }

  const { state } = await readState();
  const memberExists = state.members.some((member) => member.id === body.memberId);
  const nextOverrides = state.overrides.filter((override) => override.date !== body.date);

  if (body.remove) {
    const storageMode = await updateOverrides(nextOverrides);
    return NextResponse.json({ ok: true, overrides: nextOverrides, storageMode });
  }

  if (body.weekType && body.weekType !== "大周" && body.weekType !== "小周" && body.weekType !== "节日") {
    return NextResponse.json({ error: "排班类型不正确" }, { status: 400 });
  }

  if (body.memberId && memberExists) {
    const nextOverride: ScheduleOverride = { date: body.date, memberId: body.memberId };
    if (body.weekType) nextOverride.weekType = body.weekType;
    nextOverrides.push(nextOverride);
  } else if (body.memberId) {
    return NextResponse.json({ error: "成员不存在" }, { status: 400 });
  } else {
    return NextResponse.json({ error: "请选择成员" }, { status: 400 });
  }

  const storageMode = await updateOverrides(nextOverrides);
  return NextResponse.json({ ok: true, overrides: nextOverrides, storageMode });
}
