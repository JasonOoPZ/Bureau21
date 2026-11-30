import { randomBytes } from "node:crypto";
import type { InventoryItem, PilotState, Prisma, User } from "@prisma/client";
import { callsignFields } from "@/lib/callsign";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "./session";

/**
 * Row factories. They write straight to the test database (no route
 * involved), with defaults that make a pilot ready to play: verified email,
 * no regen pending, full motivation. Override any column per test.
 */

const DAY_MS = 86_400_000;

function uniqueSuffix(): string {
  return randomBytes(4).toString("hex");
}

export function daysAgo(days: number, from: Date = new Date()): Date {
  return new Date(from.getTime() - days * DAY_MS);
}

export interface UserOptions {
  name?: string;
  email?: string;
  /** Default true: emailVerified is set. False leaves it null (created now, after the cutoff). */
  verified?: boolean;
  createdAt?: Date;
  role?: string;
  data?: Partial<Prisma.UserUncheckedCreateInput>;
}

export async function createUser(options: UserOptions = {}): Promise<User> {
  const suffix = uniqueSuffix();
  const verified = options.verified ?? true;
  return prisma.user.create({
    data: {
      name: options.name ?? `Pilot${suffix}`,
      email: options.email ?? `pilot-${suffix}@example.test`,
      emailVerified: verified ? new Date() : null,
      role: options.role ?? "player",
      ...(options.createdAt ? { createdAt: options.createdAt } : {}),
      ...options.data,
    },
  });
}

export type PilotOverrides = Partial<Omit<Prisma.PilotStateUncheckedCreateInput, "userId">>;

export async function createPilot(user: User, overrides: PilotOverrides = {}): Promise<PilotState> {
  const now = new Date();
  const callsign = typeof overrides.callsign === "string" ? overrides.callsign : (user.name ?? `P${uniqueSuffix()}`);
  return prisma.pilotState.create({
    data: {
      userId: user.id,
      ...callsignFields(callsign),
      lastFuelRegen: now,
      lastMotivationAt: now,
      lastConfidenceResetAt: now,
      ...overrides,
    },
  });
}

export interface PlayerFixture {
  user: User;
  pilot: PilotState;
  /** Pass to `signIn` / `asUser`. */
  session: SessionUser;
}

export async function createPlayer(
  pilot: PilotOverrides = {},
  user: UserOptions = {}
): Promise<PlayerFixture> {
  const createdUser = await createUser(user);
  const createdPilot = await createPilot(createdUser, pilot);
  return {
    user: createdUser,
    pilot: createdPilot,
    session: { id: createdUser.id, name: createdUser.name, role: createdUser.role },
  };
}

export type ItemOverrides = Partial<Omit<Prisma.InventoryItemUncheckedCreateInput, "pilotId">>;

export function createItem(pilotId: string, overrides: ItemOverrides = {}): Promise<InventoryItem> {
  return prisma.inventoryItem.create({
    data: {
      pilotId,
      name: "B21 Sidearm",
      type: "weapon",
      tier: 1,
      bonusType: "atk",
      bonusAmt: 6,
      equipped: false,
      ...overrides,
    },
  });
}

/** Fresh read of the pilot row (throws if it is gone). */
export function reloadPilot(pilotId: string): Promise<PilotState> {
  return prisma.pilotState.findUniqueOrThrow({ where: { id: pilotId } });
}
