import type { Member, ScheduleSettings } from "@/lib/types";

export const DEFAULT_MEMBERS: Member[] = [
  { id: "member-1", name: "成员1" },
  { id: "member-2", name: "成员2" },
  { id: "member-3", name: "成员3" },
  { id: "member-4", name: "成员4" }
];

export const DEFAULT_SETTINGS: ScheduleSettings = {
  anchorBigWeekend: "2026-05-30",
  monthsToGenerate: 3
};

export const DEV_ADMIN_PASSWORD = "admin123";
