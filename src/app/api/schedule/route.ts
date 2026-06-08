import { NextResponse } from "next/server";
import { isAdminConfigured } from "@/lib/auth";
import { generateSchedule } from "@/lib/schedule";
import { readState } from "@/lib/store";
import type { ScheduleResponse } from "@/lib/types";

export async function GET(request: Request) {
  const { state, mode } = await readState();
  const today = new URL(request.url).searchParams.get("today") ?? undefined;
  const response: ScheduleResponse = {
    ...state,
    schedule: generateSchedule(state.members, state.overrides, state.settings, today),
    storageMode: mode,
    adminConfigured: isAdminConfigured()
  };

  return NextResponse.json(response);
}
