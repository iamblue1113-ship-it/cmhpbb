import { promises as fs } from "node:fs";
import path from "node:path";
import { DEFAULT_MEMBERS, DEFAULT_SETTINGS } from "@/lib/defaults";
import type { Member, ScheduleOverride, ScheduleState } from "@/lib/types";

const STORE_KEY = "order-review-schedule";
const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "schedule.json");

let memoryState: ScheduleState | null = null;

type KvClient = {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<unknown>;
};

type StoreMode = "kv" | "local" | "memory";

function defaultState(): ScheduleState {
  return {
    members: DEFAULT_MEMBERS,
    settings: DEFAULT_SETTINGS,
    overrides: []
  };
}

async function getKvClient(): Promise<KvClient | null> {
  if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) return null;

  const baseUrl = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;

  return {
    async get<T>(key: string): Promise<T | null> {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["GET", key]),
        cache: "no-store"
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as { result?: string | null };
      if (!payload.result) return null;
      return JSON.parse(payload.result) as T;
    },
    async set(key: string, value: unknown): Promise<unknown> {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["SET", key, JSON.stringify(value)])
      });
      if (!response.ok) throw new Error("KV write failed");
      return response.json();
    }
  };
}

async function readLocalState(): Promise<ScheduleState | null> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf8");
    return JSON.parse(raw) as ScheduleState;
  } catch {
    return null;
  }
}

async function writeLocalState(state: ScheduleState): Promise<boolean> {
  try {
    await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
    await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(state, null, 2), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function getStoreMode(): Promise<StoreMode> {
  const kv = await getKvClient();
  if (kv) return "kv";
  return "local";
}

export async function readState(): Promise<{ state: ScheduleState; mode: StoreMode }> {
  const kv = await getKvClient();
  if (kv) {
    const state = await kv.get<ScheduleState>(STORE_KEY);
    return { state: state ?? defaultState(), mode: "kv" };
  }

  const localState = await readLocalState();
  if (localState) return { state: localState, mode: "local" };

  if (!memoryState) memoryState = defaultState();
  return { state: memoryState, mode: "local" };
}

export async function writeState(state: ScheduleState): Promise<StoreMode> {
  const kv = await getKvClient();
  if (kv) {
    await kv.set(STORE_KEY, state);
    return "kv";
  }

  const wroteLocal = await writeLocalState(state);
  memoryState = state;
  return wroteLocal ? "local" : "memory";
}

export async function updateMembers(members: Member[]): Promise<StoreMode> {
  const { state } = await readState();
  const memberIds = new Set(members.map((member) => member.id));
  const overrides = state.overrides.filter((override) => override.memberId && memberIds.has(override.memberId));
  return writeState({ ...state, members, overrides });
}

export async function updateOverrides(overrides: ScheduleOverride[]): Promise<StoreMode> {
  const { state } = await readState();
  return writeState({ ...state, overrides });
}

export async function clearOverrides(): Promise<StoreMode> {
  const { state } = await readState();
  return writeState({ ...state, overrides: [] });
}
