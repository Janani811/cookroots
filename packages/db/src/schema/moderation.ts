import { index, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * A user hiding another user: the blocker no longer sees the blocked user's
 * recipes, comments or "I made this" posts, gets no notifications from them,
 * and the blocked user can't comment on the blocker's recipes.
 */
export const userBlocks = pgTable(
  "user_blocks",
  {
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    // "Who blocked this user?" (comment permission check).
    index("user_blocks_blocked_idx").on(table.blockedId),
  ]
);

export const reportTargetEnum = pgEnum("report_target", ["recipe", "comment", "tried_post", "user"]);

export const reportReasonEnum = pgEnum("report_reason", [
  "spam",
  "harassment",
  "hate",
  "sexual",
  "violence",
  "misinformation",
  "other",
]);

export const reportStatusEnum = pgEnum("report_status", ["open", "reviewed", "actioned", "dismissed"]);

/**
 * User reports of objectionable content, reviewed by the team (Google Play's
 * user-generated content policy). `targetId` points at the recipe, comment,
 * tried post or user; there's no foreign key because the target may be deleted
 * after it's reported, and the report should stay for the record.
 */
export const contentReports = pgTable(
  "content_reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
    targetType: reportTargetEnum("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    /** Author of the reported content, so repeat offenders are easy to find. */
    targetUserId: uuid("target_user_id").references(() => users.id, { onDelete: "set null" }),
    reason: reportReasonEnum("reason").notNull(),
    details: text("details"),
    status: reportStatusEnum("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (table) => [
    // One report per person per item.
    unique("content_reports_reporter_target_unique").on(table.reporterId, table.targetType, table.targetId),
    index("content_reports_status_created_idx").on(table.status, table.createdAt),
  ]
);
