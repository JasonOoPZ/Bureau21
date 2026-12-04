import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { isUniqueViolation } from "@/lib/prisma-errors";

const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("boom", { code, clientVersion: "test" });

describe("isUniqueViolation", () => {
  it("is true for a P2002 unique-constraint error", () => {
    expect(isUniqueViolation(known("P2002"))).toBe(true);
  });

  it("is false for other Prisma errors and plain errors", () => {
    expect(isUniqueViolation(known("P2025"))).toBe(false);
    expect(isUniqueViolation(new Error("P2002"))).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });
});
