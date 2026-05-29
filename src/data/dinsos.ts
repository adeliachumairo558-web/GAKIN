import { getUsers, type UserRecord } from "../services/StorageService";

export type DinsosRecord = UserRecord & { status: "GAKIN" };

export async function checkDinsosData(nik: string): Promise<DinsosRecord | null> {
  // 100% from backend API → PostgreSQL database
  const allUsers = await getUsers();
  const found = allUsers.find(u => u.nik === nik && u.gakinStatus === "GAKIN");
  return found ? { ...found, status: "GAKIN" as const } : null;
}
