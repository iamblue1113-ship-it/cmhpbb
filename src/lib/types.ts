export type Member = {
  id: string;
  name: string;
};

export type ScheduleSettings = {
  anchorBigWeekend: string;
  monthsToGenerate: number;
};

export type Weekday = "周一" | "周二" | "周三" | "周四" | "周五" | "周六" | "周日";

export type WeekType = "大周" | "小周" | "节日";

export type ScheduleOverride = {
  date: string;
  memberId?: string;
  weekType?: WeekType;
};

export type ScheduleEntry = {
  date: string;
  weekday: Weekday;
  weekType: WeekType;
  memberId: string;
  memberName: string;
  isOverridden: boolean;
  isManual: boolean;
};

export type ScheduleState = {
  members: Member[];
  settings: ScheduleSettings;
  overrides: ScheduleOverride[];
};

export type ScheduleResponse = ScheduleState & {
  schedule: ScheduleEntry[];
  storageMode: "kv" | "local" | "memory" | "edge-kv" | "edge-memory";
  adminConfigured: boolean;
};
