"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { Member, ScheduleEntry, ScheduleResponse, WeekType } from "@/lib/types";

type SaveStatus = "idle" | "saving" | "saved" | "error";
type ViewMode = "list" | "calendar";

const weekdayOrder: Record<string, number> = {
  "周一": 1,
  "周二": 2,
  "周三": 3,
  "周四": 4,
  "周五": 5,
  "周六": 6,
  "周日": 7
};

const weekdayLabels = ["一", "二", "三", "四", "五", "六", "日"];
const weekTypeOptions: WeekType[] = ["大周", "小周"];

export function SchedulerApp({ defaultAdminOpen }: { defaultAdminOpen: boolean }) {
  const [data, setData] = useState<ScheduleResponse | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [adminOpen, setAdminOpen] = useState(defaultAdminOpen);
  const [password, setPassword] = useState("");
  const [memberNames, setMemberNames] = useState<string[]>([]);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");

  async function loadSchedule() {
    setLoadError("");
    try {
      const nextData = await fetchJsonWithEdgeFallback<ScheduleResponse>(`/api/schedule?today=${formatToday()}`, {
        cache: "no-store"
      });
      setData(nextData);
      setMemberNames(nextData.members.map((member) => member.name));
    } catch {
      setLoadError("排班数据加载失败。请确认本地预览窗口没有关闭，然后刷新页面。");
    }
  }

  useEffect(() => {
    void loadSchedule();
  }, []);

  const filteredSchedule = useMemo(() => {
    if (!data) return [];
    if (selectedMemberId === "all") return data.schedule;
    return data.schedule.filter((entry) => entry.memberId === selectedMemberId);
  }, [data, selectedMemberId]);

  const scheduleByMonth = useMemo(() => groupByMonth(filteredSchedule), [filteredSchedule]);
  const selectedMember = data?.members.find((member) => member.id === selectedMemberId);
  const nextEntry = useMemo(() => findNextEntry(filteredSchedule), [filteredSchedule]);
  const monthColumnCount = useResponsiveMonthColumns();

  async function postAdmin(path: string, body: Record<string, unknown>) {
    if (!password.trim()) {
      setStatus("error");
      setMessage("请先输入管理密码");
      return false;
    }

    setStatus("saving");
    setMessage("");

    try {
      const response = await fetchWithEdgeFallback(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, ...body })
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setStatus("error");
        setMessage(result.error ?? "保存失败，请检查管理密码");
        return false;
      }
      await loadSchedule();
      setStatus("saved");
      setMessage("已保存");
      return true;
    } catch {
      setStatus("error");
      setMessage("保存失败。请确认本地预览窗口没有关闭，或稍后重试。");
      return false;
    }
  }

  async function saveMembers() {
    await postAdmin("/api/admin/members", { names: memberNames });
  }

  async function saveOverride(date: string, memberId: string, weekType?: WeekType) {
    await postAdmin("/api/admin/overrides", { date, memberId, weekType });
  }

  async function removeOverride(date: string) {
    await postAdmin("/api/admin/overrides", { date, remove: true });
  }

  async function regenerate() {
    await postAdmin("/api/admin/regenerate", {});
  }

  async function exportBackup() {
    const today = formatToday();
    downloadJson(
      {
        exportedAt: new Date().toISOString(),
        today,
        storageMode: data?.storageMode,
        members: data?.members ?? [],
        settings: data?.settings,
        overrides: data?.overrides ?? [],
        schedule: data?.schedule ?? []
      },
      `order-review-schedule-backup-${today}.json`
    );
    setStatus("saved");
    setMessage("备份已导出");
  }

  function exitAdminMode() {
    setAdminOpen(false);
    setPassword("");
    setStatus("idle");
    setMessage("");
  }

  if (!data) {
    return (
      <main className="pageShell">
        <section className="heroPanel loadingHero">
          <div>
            <h1>周末排班表</h1>
          </div>
          <div className="loadingPill">{loadError ? "加载失败" : "加载中"}</div>
        </section>
        {loadError ? (
          <div className="notice">
            {loadError}
            <button className="noticeButton" type="button" onClick={() => void loadSchedule()}>
              重新加载
            </button>
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <main className="pageShell">
      <section className="heroPanel">
        <div className="heroCopy">
          <h1>周末排班表</h1>
        </div>
      </section>

      {!data.adminConfigured ? (
        <div className="notice">当前未设置正式管理密码，本地开发默认密码为 admin123。部署公网前请配置 ADMIN_PASSWORD。</div>
      ) : null}

      <section className="controlPanel">
        <div className="controlBlock">
          <span className="controlLabel">成员</span>
          <div className="chipGroup" role="tablist" aria-label="成员筛选">
            <button
              className={selectedMemberId === "all" ? "chip active" : "chip"}
              type="button"
              onClick={() => setSelectedMemberId("all")}
            >
              全部
            </button>
            {data.members.map((member) => (
              <button
                className={selectedMemberId === member.id ? "chip active" : "chip"}
                key={member.id}
                type="button"
                onClick={() => setSelectedMemberId(member.id)}
              >
                <span className="memberDot">{member.name.slice(0, 1)}</span>
                {member.name}
              </button>
            ))}
          </div>
        </div>

        <div className="controlActions">
          <div className="segmented" aria-label="视图切换">
            <button className={viewMode === "list" ? "active" : ""} type="button" onClick={() => setViewMode("list")}>
              列表
            </button>
            <button
              className={viewMode === "calendar" ? "active" : ""}
              type="button"
              onClick={() => setViewMode("calendar")}
            >
              日历
            </button>
          </div>
          <button className="primaryGhost" type="button" onClick={() => setAdminOpen((value) => !value)}>
            {adminOpen ? "关闭管理" : "管理"}
          </button>
        </div>
      </section>

      {adminOpen ? (
        <section className="adminModeBar">
          <div>
            <strong>管理模式已开启</strong>
            <span>日历可编辑，列表仅查看。</span>
          </div>
          <button type="button" onClick={exitAdminMode}>
            退出管理
          </button>
        </section>
      ) : null}

      <section className="overviewGrid" aria-label="排班概览">
        <div className="overviewCard">
          <span>当前查看</span>
          <strong>{selectedMember?.name ?? "全部成员"}</strong>
        </div>
        <div className="overviewCard">
          <span>下次审核</span>
          <strong>{nextEntry ? `${nextEntry.date.slice(5)} ${nextEntry.memberName}` : "暂无"}</strong>
        </div>
      </section>

      {adminOpen ? (
        <section className="adminPanel">
          <div className="panelHeader">
            <div>
              <p className="eyebrow dark">管理</p>
              <h2>排班控制台</h2>
            </div>
            <span className={`statusText ${status}`}>{status === "idle" ? "等待操作" : message}</span>
          </div>

          <div className="adminGrid">
            <label className="field">
              <span>管理密码</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="输入管理密码"
              />
            </label>

            <div className="memberEditor">
              {memberNames.map((name, index) => (
                <label className="field" key={index}>
                  <span>成员 {index + 1}</span>
                  <input
                    value={name}
                    onChange={(event) => {
                      const next = [...memberNames];
                      next[index] = event.target.value;
                      setMemberNames(next);
                    }}
                  />
                </label>
              ))}
            </div>

            <div className="adminActions">
              <button type="button" onClick={() => setMemberNames([...memberNames, ""])}>
                添加成员
              </button>
              <button className="primaryButton" type="button" onClick={saveMembers}>
                保存成员
              </button>
              <button type="button" onClick={regenerate}>
                清空调整
              </button>
              <button type="button" onClick={exportBackup}>
                导出备份
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {viewMode === "list" ? (
        <ScheduleList
          columnCount={monthColumnCount}
          months={scheduleByMonth}
        />
      ) : (
        <ScheduleCalendar
          adminOpen={adminOpen}
          columnCount={monthColumnCount}
          members={data.members}
          months={scheduleByMonth}
          onOverride={saveOverride}
          onRemove={removeOverride}
        />
      )}
    </main>
  );
}

function ScheduleList({
  columnCount,
  months
}: {
  columnCount: number;
  months: Array<{ label: string; entries: ScheduleEntry[] }>;
}) {
  const columns = distributeMonths(months, columnCount);

  return (
    <section className="scheduleArea" style={{ "--schedule-columns": columns.length } as CSSProperties}>
      {columns.map((column, columnIndex) => (
        <div className="scheduleColumn" key={`list-column-${columnIndex}`}>
          {column.map((month) => (
            <div className="monthSection" key={month.label}>
              <div className="sectionTitle">
                <h2>{month.label}</h2>
              </div>
              <div className="scheduleList">
                {month.entries.sort(sortEntry).map((entry) => (
                  <article className="scheduleCard" key={entry.date}>
                    <div className="dateTile">
                      <strong>{entry.date.slice(8)}</strong>
                      <span>{entry.date.slice(5, 7)}月 · {entry.weekday}</span>
                    </div>
                    <div className="shiftInfo">
                      <div className="shiftLine">
                        <span className={`weekTag ${weekTagClass(entry.weekType)}`}>{entry.weekType}</span>
                        {entry.isOverridden ? <span className="overrideTag">已调整</span> : null}
                      </div>
                      <div className="assignee">
                        <strong>{entry.memberName}</strong>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

function ScheduleCalendar({
  adminOpen,
  columnCount,
  members,
  months,
  onOverride,
  onRemove
}: {
  adminOpen: boolean;
  columnCount: number;
  members: Member[];
  months: Array<{ label: string; entries: ScheduleEntry[] }>;
  onOverride(date: string, memberId: string, weekType?: WeekType): Promise<void>;
  onRemove(date: string): Promise<void>;
}) {
  const columns = distributeMonths(months, columnCount);

  return (
    <section className="scheduleArea" style={{ "--schedule-columns": columns.length } as CSSProperties}>
      {columns.map((column, columnIndex) => (
        <div className="scheduleColumn" key={`calendar-column-${columnIndex}`}>
          {column.map((month) => (
            <div className="monthSection" key={month.label}>
              <div className="sectionTitle">
                <h2>{month.label}</h2>
              </div>
              <div className="calendarGrid">
                {weekdayLabels.map((label) => (
                  <div className="calendarHead" key={label}>
                    {label}
                  </div>
                ))}
                {buildCalendarCells(month.entries).map((cell) => (
                  <div className={cell.date ? "calendarCell" : "calendarCell empty"} key={cell.key}>
                    {cell.date ? <span className="calendarDate">{cell.date.slice(8)}</span> : null}
                    {cell.entries.map((entry) => (
                      <div className="calendarShift" key={entry.date}>
                        <span className={`weekTag ${weekTagClass(entry.weekType)}`}>{entry.weekType}</span>
                        <strong>{entry.memberName}</strong>
                        {adminOpen ? (
                          <div className="calendarEditor">
                            <select
                              value={entry.memberId}
                              onChange={(event) => void onOverride(entry.date, event.target.value, entry.weekType)}
                              aria-label={`${entry.date} 调整审核人`}
                            >
                              {members.map((member) => (
                                <option key={member.id} value={member.id}>
                                  {member.name}
                                </option>
                              ))}
                            </select>
                            <select
                              value={entry.weekType}
                              onChange={(event) => void onOverride(entry.date, entry.memberId, event.target.value as WeekType)}
                              aria-label={`${entry.date} 调整大小周`}
                            >
                              {getEditableWeekTypes(entry.weekType).map((weekType) => (
                                <option key={weekType} value={weekType}>
                                  {weekType}
                                </option>
                              ))}
                            </select>
                            {entry.isOverridden ? (
                              <button type="button" onClick={() => void onRemove(entry.date)}>
                                清除
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ))}
                    {adminOpen && cell.date && cell.entries.length === 0 ? (
                      <CalendarAddForm date={cell.date} members={members} onOverride={onOverride} />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

function CalendarAddForm({
  date,
  members,
  onOverride
}: {
  date: string;
  members: Member[];
  onOverride(date: string, memberId: string, weekType?: WeekType): Promise<void>;
}) {
  const [memberId, setMemberId] = useState(members[0]?.id ?? "");

  if (members.length === 0) return null;

  return (
    <div className="calendarAddForm">
      <select value={memberId} onChange={(event) => setMemberId(event.target.value)} aria-label={`${date} 新增审核人`}>
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {member.name}
          </option>
        ))}
      </select>
      <span className="calendarAddType">节日</span>
      <button type="button" onClick={() => void onOverride(date, memberId, "节日")}>
        添加
      </button>
    </div>
  );
}

function getEditableWeekTypes(weekType: WeekType): WeekType[] {
  return weekType === "节日" ? ["节日"] : weekTypeOptions;
}

function weekTagClass(weekType: WeekType) {
  if (weekType === "大周") return "big";
  if (weekType === "节日") return "holiday";
  return "small";
}

function groupByMonth(entries: ScheduleEntry[]) {
  const months = new Map<string, ScheduleEntry[]>();
  for (const entry of entries) {
    const label = `${entry.date.slice(0, 4)}年${entry.date.slice(5, 7)}月`;
    months.set(label, [...(months.get(label) ?? []), entry]);
  }
  return Array.from(months.entries()).map(([label, monthEntries]) => ({ label, entries: monthEntries }));
}

function distributeMonths<T>(months: T[], columnCount: number): T[][] {
  const safeColumnCount = Math.min(Math.max(columnCount, 1), Math.max(months.length, 1));
  const columns: T[][] = Array.from({ length: safeColumnCount }, () => []);
  months.forEach((month, index) => {
    columns[index % safeColumnCount].push(month);
  });
  return columns.filter((column) => column.length > 0);
}

function useResponsiveMonthColumns() {
  const [columnCount, setColumnCount] = useState(1);

  useEffect(() => {
    function updateColumnCount() {
      const width = window.innerWidth;
      if (width >= 1180) {
        setColumnCount(4);
      } else if (width >= 860) {
        setColumnCount(3);
      } else if (width >= 520) {
        setColumnCount(2);
      } else {
        setColumnCount(1);
      }
    }

    updateColumnCount();
    window.addEventListener("resize", updateColumnCount);
    return () => window.removeEventListener("resize", updateColumnCount);
  }, []);

  return columnCount;
}

function buildCalendarCells(entries: ScheduleEntry[]) {
  if (entries.length === 0) return [];
  const firstEntry = entries[0];
  const year = Number(firstEntry.date.slice(0, 4));
  const monthIndex = Number(firstEntry.date.slice(5, 7)) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = toMondayIndex(new Date(year, monthIndex, 1).getDay());
  const entryMap = new Map<string, ScheduleEntry[]>();
  for (const entry of entries) {
    entryMap.set(entry.date, [...(entryMap.get(entry.date) ?? []), entry]);
  }

  const cells: Array<{ key: string; date: string; entries: ScheduleEntry[] }> = [];
  for (let index = 0; index < firstWeekday; index += 1) {
    cells.push({ key: `empty-${index}`, date: "", entries: [] });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push({ key: date, date, entries: entryMap.get(date) ?? [] });
  }
  return cells;
}

function findNextEntry(entries: ScheduleEntry[]) {
  const today = formatToday();
  return [...entries].sort(sortEntry).find((entry) => entry.date >= today) ?? entries[0];
}

function formatToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function fetchJsonWithEdgeFallback<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchWithEdgeFallback(path, init);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return (await response.json()) as T;
}

async function fetchWithEdgeFallback(path: string, init?: RequestInit) {
  const edgePath = path.replace(/^\/api(\/|$)/, "/eo-api$1");
  if (edgePath === path) {
    return fetch(path, init);
  }

  const edgeResponse = await fetch(edgePath, init);
  if (edgeResponse.status !== 404) return edgeResponse;
  return fetch(path, init);
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function toMondayIndex(day: number) {
  return day === 0 ? 6 : day - 1;
}

function sortEntry(a: ScheduleEntry, b: ScheduleEntry) {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  return weekdayOrder[a.weekday] - weekdayOrder[b.weekday];
}
