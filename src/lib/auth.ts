import { DEV_ADMIN_PASSWORD } from "@/lib/defaults";

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function verifyAdminPassword(password: unknown): boolean {
  if (typeof password !== "string") return false;
  const expected = process.env.ADMIN_PASSWORD || DEV_ADMIN_PASSWORD;
  return password === expected;
}
