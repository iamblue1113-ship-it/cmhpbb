const STORE_KEY = "order_review_schedule";

const DEFAULT_MEMBERS = [
  { id: "member-1", name: "成员1" },
  { id: "member-2", name: "成员2" },
  { id: "member-3", name: "成员3" },
  { id: "member-4", name: "成员4" }
];

const DEFAULT_SETTINGS = {
  anchorBigWeekend: "2026-05-30",
  monthsToGenerate: 3
};

const DEV_ADMIN_PASSWORD = "admin123";
const DAY_MS = 24 * 60 * 60 * 1000;

export default async function onRequest(context) {
  const request = context.request;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/eo-api/, "") || "/";

  try {
    if (request.method === "GET" && route === "/schedule") {
      return getSchedule(context, url.searchParams.get("today"));
    }

    if (request.method === "POST" && route === "/admin/members") {
      return updateMembersHandler(context, await readJson(request));
    }

    if (request.method === "POST" && route === "/admin/overrides") {
      return updateOverridesHandler(context, await readJson(request));
    }

    if (request.method === "POST" && route === "/admin/regenerate") {
      return regenerateHandler(context, await readJson(request));
    }

    return json({ error: "接口不存在" }, 404);
  } catch (error) {
    return json({ error: "接口处理失败", detail: error instanceof Error ? error.message : String(error) }, 500);
  }
}

async function getSchedule(context, today) {
  const { state, mode } = await readState(context);
  return json({
    ...state,
    schedule: generateSchedule(state.members, state.overrides, state.settings, today || undefined),
    storageMode: mode,
    adminConfigured: Boolean(readEnv(context, "ADMIN_PASSWORD"))
  });
}

async function updateMembersHandler(context, body) {
  if (!verifyAdminPassword(context, body.password)) {
    return json({ error: "管理密码不正确" }, 401);
  }

  if (!Array.isArray(body.names)) {
    return json({ error: "成员名单格式不正确" }, 400);
  }

  const members = normalizeMembers(body.names);
  if (members.length === 0) {
    return json({ error: "至少需要 1 名成员" }, 400);
  }

  const { state } = await readState(context);
  const memberIds = new Set(members.map((member) => member.id));
  const overrides = state.overrides.filter((override) => override.memberId && memberIds.has(override.memberId));
  const storageMode = await writeState(context, { ...state, members, overrides });

  return json({ ok: true, members, storageMode });
}

async function updateOverridesHandler(context, body) {
  if (!verifyAdminPassword(context, body.password)) {
    return json({ error: "管理密码不正确" }, 401);
  }

  if (typeof body.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    return json({ error: "日期格式不正确" }, 400);
  }

  const { state } = await readState(context);
  const memberExists = state.members.some((member) => member.id === body.memberId);
  const nextOverrides = state.overrides.filter((override) => override.date !== body.date);

  if (body.remove) {
    const storageMode = await writeState(context, { ...state, overrides: nextOverrides });
    return json({ ok: true, overrides: nextOverrides, storageMode });
  }

  if (body.weekType && body.weekType !== "大周" && body.weekType !== "小周" && body.weekType !== "节日") {
    return json({ error: "排班类型不正确" }, 400);
  }

  if (body.memberId && memberExists) {
    const nextOverride = { date: body.date, memberId: body.memberId };
    if (body.weekType) nextOverride.weekType = body.weekType;
    nextOverrides.push(nextOverride);
  } else if (body.memberId) {
    return json({ error: "成员不存在" }, 400);
  } else {
    return json({ error: "请选择成员" }, 400);
  }

  const storageMode = await writeState(context, { ...state, overrides: nextOverrides });
  return json({ ok: true, overrides: nextOverrides, storageMode });
}

async function regenerateHandler(context, body) {
  if (!verifyAdminPassword(context, body.password)) {
    return json({ error: "管理密码不正确" }, 401);
  }

  const { state } = await readState(context);
  const storageMode = await writeState(context, { ...state, overrides: [] });
  return json({ ok: true, storageMode });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function defaultState() {
  return {
    members: DEFAULT_MEMBERS,
    settings: DEFAULT_SETTINGS,
    overrides: []
  };
}

async function readState(context) {
  const kv = getBoundKv(context);
  if (!kv) {
    globalThis.__orderReviewScheduleState ||= defaultState();
    return { state: globalThis.__orderReviewScheduleState, mode: "edge-memory" };
  }

  const state = await readKvJson(kv, STORE_KEY);
  return { state: normalizeState(state), mode: "edge-kv" };
}

async function writeState(context, state) {
  const kv = getBoundKv(context);
  if (!kv) {
    globalThis.__orderReviewScheduleState = state;
    return "edge-memory";
  }

  await kv.put(STORE_KEY, JSON.stringify(state));
  return "edge-kv";
}

async function readKvJson(kv, key) {
  const value = await kv.get(key, { type: "json" });
  if (value) return value;
  return null;
}

function getBoundKv(context) {
  return (
    context.env?.SCHEDULE_KV ||
    globalThis.SCHEDULE_KV ||
    context.env?.schedule_kv ||
    globalThis.schedule_kv ||
    context.env?.my_kv ||
    globalThis.my_kv ||
    null
  );
}

function readEnv(context, key) {
  return context.env?.[key] || globalThis[key] || "";
}

function verifyAdminPassword(context, password) {
  if (typeof password !== "string") return false;
  return password === (readEnv(context, "ADMIN_PASSWORD") || DEV_ADMIN_PASSWORD);
}

function normalizeState(state) {
  if (!state || !Array.isArray(state.members)) return defaultState();
  return {
    members: state.members,
    settings: state.settings || DEFAULT_SETTINGS,
    overrides: Array.isArray(state.overrides) ? state.overrides : []
  };
}

function normalizeMembers(names) {
  return names
    .map((name, index) => ({
      id: `member-${index + 1}`,
      name: String(name || "").trim()
    }))
    .filter((member) => member.name.length > 0);
}

function generateSchedule(members, overrides, settings = DEFAULT_SETTINGS, todayDate = formatLocalDateOnly()) {
  const activeMembers = members.filter((member) => member.name.trim().length > 0);
  if (activeMembers.length === 0) return [];

  const anchor = parseDateOnly(settings.anchorBigWeekend);
  const today = parseDateOnly(todayDate);
  const visibleStart = today > anchor ? today : anchor;
  const end = addMonths(visibleStart, settings.monthsToGenerate);
  const overrideMap = new Map(overrides.map((item) => [item.date, item.memberId]));
  const fullOverrideMap = new Map(overrides.map((item) => [item.date, item]));
  const entries = [];
  const automaticDates = new Set();
  let rotationIndex = 0;

  for (let cursor = anchor; cursor < end; cursor = addDays(cursor, 1)) {
    const weekday = getChineseWeekend(cursor);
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
    const selectedMember = activeMembers.find((member) => member.id === overrideMemberId) || automaticMember;
    const selectedWeekType = override?.weekType || (isBigWeek ? "大周" : "小周");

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

function parseDateOnly(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function formatLocalDateOnly(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function addMonths(date, months) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}

function diffDays(later, earlier) {
  return Math.floor((later.getTime() - earlier.getTime()) / DAY_MS);
}

function getChineseWeekend(date) {
  const day = date.getUTCDay();
  if (day === 6) return "周六";
  if (day === 0) return "周日";
  return null;
}

function getChineseWeekdayLabel(date) {
  return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][date.getUTCDay()];
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
