import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

const applicationTables = {
  siteControl: defineTable({
    key: v.string(), year2027: v.boolean(), locked: v.boolean(), revision: v.number(),
    graduationRevision: v.number(), lockRevision: v.number(), unlockRevision: v.number(),
  }).index("by_key", ["key"]),
  siteOwnerSessions: defineTable({
    tokenHash: v.string(), expiresAt: v.number(), lockRevision: v.number(),
  }).index("by_token", ["tokenHash"]).index("by_expiry", ["expiresAt"]),
  siteControlTickets: defineTable({
    tokenHash: v.string(),
    effect: v.union(v.literal("graduate"), v.literal("lock"), v.literal("unlock"), v.literal("owner")),
    expiresAt: v.number(), expectedRevision: v.number(),
  }).index("by_token", ["tokenHash"]).index("by_expiry", ["expiresAt"]),
  siteCodeAttempts: defineTable({
    key: v.string(), count: v.number(), windowStart: v.number(),
  }).index("by_key", ["key"]),
  calendarDays: defineTable({
    year: v.number(),
    month: v.number(), // 1-12
    day: v.number(),
    color: v.optional(v.string()), // hex color
    assignments: v.array(
      v.object({
        id: v.string(),
        title: v.string(),
        description: v.string(),
      })
    ),
  }).index("by_year_month_day", ["year", "month", "day"]),

  ownerConfig: defineTable({
    key: v.string(), // "owner_password"
    value: v.string(),
  }).index("by_key", ["key"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});

