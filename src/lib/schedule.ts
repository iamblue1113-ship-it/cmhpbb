import { DEFAULT_SETTINGS } from "@/lib/defaults";
import {
  addDays,
  addMonths,
  diffDays,
  formatDateOnly,
  formatLocalDateOnly,
  getChineseWeekday,
  getChineseWeekdayLabel,
  parseDateOnly
} from "@/lib/date";
import type { Member, ScheduleEntry, ScheduleOverride, ScheduleSettings } from "@/lib/types";

export function generateSchedule(
  members: Member[],
  overrides: ScheduleOverride[],
  settings: ScheduleSettings = DEFAULT_SETTINGS,
  todayDate = formatLocalDateOnly()
): ScheduleEntry[] {
  const activeMembers = members.filter((member) => member.name.trim().length > 0);
  if (activeMembers.length === 0) return [];

  const anchor = parseDateOnly(settings.anchorBigWeekend);
  const today = parseDateOnly(todayDate);
  const visibleStart = today > anchor ? today : anchor;
  const end = addMonths(visibleStart, settings.monthsToGenerate);
  const overrideMap = new Map(overrides.map((item) => [item.date, item.memberId]));
  const fullOverrideMap = new Map(overrides.map((item) => [item.date, item]));
  const entries: ScheduleEntry[] = [];
  const automaticDates = new Set<string>();
  let rotationIndex = 0;

  for (let cursor = anchor; cursor < end; cursor = addDays(cursor, 1)) {
    const weekday = getChineseWeekday(cursor);
    if (!weekday) continue;

    const daysFromAnchor = diffDays(cursor, anchor);
    const weekIndex = Math.floor(daysFromAnchor / 7);
    const isBigWeek = weekIndex % 2 === 0;

    if (!isBigWeek && weekday === "周六") continue;

    const date = formatDateOnly(cursor);
    const automaticMember = activeMembers[rotationIndex % activeMembers.length];
    rotationIndex += 1;

    if (cursor < visibleStart) continue;

    automaticDates.add(date);
    const override = fullOverrideMap.get(date);
    const overrideMemberId = overrideMap.get(date);
    const selectedMember = activeMembers.find((member) => member.id === overrideMemberId) ?? automaticMember;
    const selectedWeekType = override?.weekType ?? (isBigWeek ? "大周" : "小周");

    entries.push({
      date,
      weekday,
      weekType: selectedWeekType,
      memberId: selectedMember.id,
      memberName: selectedMember.name,
      isOverridden: (selectedMember.id !== automaticMember.id && Boolean(overrideMemberId)) || Boolean(override?.weekType),
      isManual: false
    });
  }

  for (const override of overrides) {
    if (!override.memberId || !override.weekType || automaticDates.has(override.date)) continue;

    const date = parseDateOnly(override.date);
    if (date < visibleStart || date >= end) continue;

    const member = activeMembers.find((item) => item.id === override.memberId);
    if (!member) continue;

    entries.push({
      date: override.date,
      weekday: getChineseWeekdayLabel(date),
      weekType: override.weekType,
      memberId: member.id,
      memberName: member.name,
      isOverridden: true,
      isManual: true
    });
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function normalizeMembers(names: string[]): Member[] {
  return names
    .map((name, index) => ({
      id: `member-${index + 1}`,
      name: name.trim()
    }))
    .filter((member) => member.name.length > 0);
}
