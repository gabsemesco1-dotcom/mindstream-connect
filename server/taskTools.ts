import { FunctionDeclaration, Type } from "@google/genai";
import { randomUUID } from "crypto";

export type Priority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "progress" | "completed";
export type RecurrenceFrequency =
  | "none"
  | "daily"
  | "weekly"
  | "biweekly"
  | "monthly";

export interface TaskRecord {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: Priority;
  status: TaskStatus;
  notes: string;
  completedPercent?: number;
  nextMilestone?: string;
  recurrence?: RecurrenceFrequency;
}

export type AiTaskOperation =
  | { type: "create"; task: TaskRecord }
  | {
      type: "update";
      taskId: string;
      updates: Partial<
        Pick<
          TaskRecord,
          | "title"
          | "subject"
          | "dueDate"
          | "priority"
          | "status"
          | "notes"
          | "completedPercent"
          | "nextMilestone"
          | "recurrence"
        >
      >;
    }
  | { type: "complete"; taskId: string }
  | { type: "delete"; taskId: string; title: string };

export interface PendingTaskDelete {
  taskId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: Priority;
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isValidPriority(value: unknown): value is Priority {
  return value === "low" || value === "medium" || value === "high";
}

function isValidStatus(value: unknown): value is TaskStatus {
  return value === "pending" || value === "progress" || value === "completed";
}

export function isValidRecurrence(value: unknown): value is RecurrenceFrequency {
  return (
    value === "none" ||
    value === "daily" ||
    value === "weekly" ||
    value === "biweekly" ||
    value === "monthly"
  );
}

export function computeNextRecurrenceDate(
  dueDate: string,
  recurrence: RecurrenceFrequency
): string | null {
  if (recurrence === "none" || !isValidIsoDate(dueDate)) return null;
  const [y, m, d] = dueDate.split("-").map(Number);
  let targetDate: Date;

  if (recurrence === "daily") {
    targetDate = new Date(Date.UTC(y, m - 1, d + 1));
  } else if (recurrence === "weekly") {
    targetDate = new Date(Date.UTC(y, m - 1, d + 7));
  } else if (recurrence === "biweekly") {
    targetDate = new Date(Date.UTC(y, m - 1, d + 14));
  } else {
    // 'monthly': advance 1 calendar month, clamping to target month's last day (e.g., Jan 31 -> Feb 28/29)
    const rawTargetMonth = m; // m is 1-based, so (m - 1) + 1 === m
    const targetYear = y + Math.floor(rawTargetMonth / 12);
    const targetMonth = rawTargetMonth % 12;
    const daysInTargetMonth = new Date(
      Date.UTC(targetYear, targetMonth + 1, 0)
    ).getUTCDate();
    const clampedDay = Math.min(d, daysInTargetMonth);
    targetDate = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  }

  const nextY = targetDate.getUTCFullYear();
  const nextM = String(targetDate.getUTCMonth() + 1).padStart(2, "0");
  const nextD = String(targetDate.getUTCDate()).padStart(2, "0");
  return `${nextY}-${nextM}-${nextD}`;
}

export function normalizeClientTasks(rawTasks: unknown): TaskRecord[] {
  if (!Array.isArray(rawTasks)) return [];
  const normalized: TaskRecord[] = [];
  for (const item of rawTasks) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== "string" || !obj.id.trim()) continue;
    if (typeof obj.title !== "string" || !obj.title.trim()) continue;
    normalized.push({
      id: obj.id.trim(),
      title: obj.title.trim(),
      subject:
        typeof obj.subject === "string" && obj.subject.trim()
          ? obj.subject.trim()
          : "General Study",
      dueDate: isValidIsoDate(obj.dueDate) ? obj.dueDate.trim() : "",
      priority: isValidPriority(obj.priority) ? obj.priority : "medium",
      status: isValidStatus(obj.status) ? obj.status : "pending",
      notes: typeof obj.notes === "string" ? obj.notes : "",
      completedPercent:
        typeof obj.completedPercent === "number" &&
        Number.isFinite(obj.completedPercent)
          ? Math.max(0, Math.min(100, Math.round(obj.completedPercent)))
          : obj.status === "completed"
            ? 100
            : 0,
      nextMilestone:
        typeof obj.nextMilestone === "string" ? obj.nextMilestone : undefined,
      recurrence: isValidRecurrence(obj.recurrence) ? obj.recurrence : "none",
    });
  }
  return normalized;
}

export const TASK_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "list_tasks",
    description:
      "Retrieve and summarize the student's existing tasks, with accurate overdue, due-today, upcoming, and completed counts. Use this whenever asked to view, summarize, check overdue/upcoming assignments, or inspect tasks before taking action.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: {
          type: Type.STRING,
          description:
            "Optional status filter: 'all', 'pending', 'progress', or 'completed'. Defaults to 'all'.",
        },
        priority: {
          type: Type.STRING,
          description:
            "Optional priority filter: 'all', 'low', 'medium', or 'high'. Defaults to 'all'.",
        },
        timeframe: {
          type: Type.STRING,
          description:
            "Optional deadline timeframe filter relative to currentDate: 'all', 'overdue', 'today', or 'upcoming'. Defaults to 'all'.",
        },
        recurrence: {
          type: Type.STRING,
          description:
            "Optional recurrence filter: 'all' (default), 'recurring', 'none', 'daily', 'weekly', 'biweekly', or 'monthly'.",
        },
        searchQuery: {
          type: Type.STRING,
          description:
            "Optional text query matching task title, subject, or notes.",
        },
        sortBy: {
          type: Type.STRING,
          description:
            "Sort order: 'dueDate' (default), 'priority', or 'status'.",
        },
      },
    },
  },
  {
    name: "organize_tasks",
    description:
      "Analyze incomplete tasks and rank them into an organized action plan based on overdue status, closest deadline, and priority (high > medium > low).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        focusArea: {
          type: Type.STRING,
          description:
            "Optional subject or keyword to focus the organized plan on.",
        },
      },
    },
  },
  {
    name: "create_task",
    description:
      "Create a brand-new academic task (one-time or recurring) from natural-language instructions. Always resolve relative dates like 'tomorrow' or 'next Friday' into YYYY-MM-DD using currentDate.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Concise, clear task title (1 to 160 characters).",
        },
        subject: {
          type: Type.STRING,
          description:
            "Subject, course, or project name. Use 'General Study' if unspecified.",
        },
        dueDate: {
          type: Type.STRING,
          description: "Due date (or first occurrence due date for recurring tasks) strictly in YYYY-MM-DD format.",
        },
        priority: {
          type: Type.STRING,
          description: "Task priority: 'low', 'medium', or 'high'.",
        },
        recurrence: {
          type: Type.STRING,
          description:
            "Optional repeat frequency: 'none' (default), 'daily', 'weekly', 'biweekly', or 'monthly'. Use when the user asks for a recurring task (e.g., every day, weekly, every 2 weeks, monthly).",
        },
        notes: {
          type: Type.STRING,
          description: "Description, scope, or notes for the task.",
        },
        status: {
          type: Type.STRING,
          description:
            "Initial status: 'pending' (default) or 'progress'.",
        },
      },
      required: ["title", "subject", "dueDate", "priority"],
    },
  },
  {
    name: "update_task",
    description:
      "Edit an existing task's title, subject, notes/description, dueDate, priority, recurrence, status, or completedPercent. ONLY pass a real taskId from the user's current tasks. Never invent IDs. If the user's request is ambiguous and could match multiple tasks, ask for clarification instead of calling update_task.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: {
          type: Type.STRING,
          description: "Exact existing task ID to update.",
        },
        title: {
          type: Type.STRING,
          description: "Updated task title.",
        },
        subject: {
          type: Type.STRING,
          description: "Updated subject or course.",
        },
        dueDate: {
          type: Type.STRING,
          description: "Updated deadline strictly in YYYY-MM-DD format.",
        },
        priority: {
          type: Type.STRING,
          description: "Updated priority: 'low', 'medium', or 'high'.",
        },
        recurrence: {
          type: Type.STRING,
          description:
            "Updated repeat frequency: 'none', 'daily', 'weekly', 'biweekly', or 'monthly'. Pass 'none' to stop a recurring schedule.",
        },
        status: {
          type: Type.STRING,
          description: "Updated status: 'pending', 'progress', or 'completed'.",
        },
        notes: {
          type: Type.STRING,
          description: "Updated description or notes.",
        },
        completedPercent: {
          type: Type.NUMBER,
          description: "Updated completion percentage from 0 to 100.",
        },
      },
      required: ["taskId"],
    },
  },
  {
    name: "complete_task",
    description:
      "Mark a specific existing task as completed (status='completed', completedPercent=100). ONLY use a verified taskId. If multiple tasks could match, ask for clarification first.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: {
          type: Type.STRING,
          description: "Exact existing task ID to mark completed.",
        },
      },
      required: ["taskId"],
    },
  },
  {
    name: "request_delete_task",
    description:
      "Request explicit user confirmation before deleting a task. ALWAYS call this when the user asks to delete a task for the first time (never delete immediately). If multiple tasks match, ask for clarification first without calling this tool.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: {
          type: Type.STRING,
          description: "Exact existing task ID the user wants to delete.",
        },
        reason: {
          type: Type.STRING,
          description: "Brief context for the confirmation prompt.",
        },
      },
      required: ["taskId"],
    },
  },
  {
    name: "confirm_delete_task",
    description:
      "Finalize deletion of a task ONLY when pendingDeleteTask matches this exact taskId AND the user has explicitly confirmed deletion in their message.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: {
          type: Type.STRING,
          description:
            "Exact existing task ID that matches pendingDeleteTask.",
        },
      },
      required: ["taskId"],
    },
  },
];

function computeDayDelta(dueDate: string, currentDate: string): number | null {
  if (!isValidIsoDate(dueDate) || !isValidIsoDate(currentDate)) return null;
  const a = Date.parse(`${dueDate}T00:00:00Z`);
  const b = Date.parse(`${currentDate}T00:00:00Z`);
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export interface ToolExecutionContext {
  workingTasks: TaskRecord[];
  operations: AiTaskOperation[];
  currentDate: string;
  pendingDeleteTaskId?: string | null;
  setPendingDelete: (pd: PendingTaskDelete | null) => void;
}

export function executeTaskToolCall(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Record<string, unknown> {
  const { workingTasks, operations, currentDate } = ctx;

  switch (name) {
    case "list_tasks": {
      const statusFilter =
        typeof args.status === "string" ? args.status.toLowerCase() : "all";
      const priorityFilter =
        typeof args.priority === "string" ? args.priority.toLowerCase() : "all";
      const timeframe =
        typeof args.timeframe === "string"
          ? args.timeframe.toLowerCase()
          : "all";
      const recurrenceFilter =
        typeof args.recurrence === "string"
          ? args.recurrence.trim().toLowerCase()
          : "all";
      const searchQuery =
        typeof args.searchQuery === "string"
          ? args.searchQuery.trim().toLowerCase()
          : "";
      const sortBy =
        typeof args.sortBy === "string" ? args.sortBy : "dueDate";

      const overdueTasks = workingTasks.filter(
        (t) =>
          t.status !== "completed" &&
          isValidIsoDate(t.dueDate) &&
          t.dueDate < currentDate
      );
      const dueTodayTasks = workingTasks.filter(
        (t) => t.status !== "completed" && t.dueDate === currentDate
      );
      const upcomingTasks = workingTasks.filter(
        (t) =>
          t.status !== "completed" &&
          isValidIsoDate(t.dueDate) &&
          t.dueDate > currentDate
      );
      const completedTasks = workingTasks.filter(
        (t) => t.status === "completed"
      );
      const recurringTasks = workingTasks.filter(
        (t) => (t.recurrence || "none") !== "none"
      );

      let matched = workingTasks.filter((t) => {
        if (statusFilter !== "all" && t.status !== statusFilter) return false;
        if (priorityFilter !== "all" && t.priority !== priorityFilter)
          return false;
        const taskRecurrence = t.recurrence || "none";
        if (recurrenceFilter === "recurring") {
          if (taskRecurrence === "none") return false;
        } else if (recurrenceFilter !== "all") {
          if (taskRecurrence !== recurrenceFilter) return false;
        }
        if (timeframe === "overdue") {
          if (
            t.status === "completed" ||
            !isValidIsoDate(t.dueDate) ||
            t.dueDate >= currentDate
          )
            return false;
        } else if (timeframe === "today") {
          if (t.dueDate !== currentDate) return false;
        } else if (timeframe === "upcoming") {
          if (
            t.status === "completed" ||
            !isValidIsoDate(t.dueDate) ||
            t.dueDate < currentDate
          )
            return false;
        }
        if (searchQuery) {
          const hay =
            `${t.title} ${t.subject} ${t.notes}`.toLowerCase();
          if (!hay.includes(searchQuery)) return false;
        }
        return true;
      });

      matched = matched.slice().sort((a, b) => {
        if (sortBy === "priority") {
          const diff =
            PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
          if (diff !== 0) return diff;
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (sortBy === "status") {
          const order: Record<TaskStatus, number> = {
            pending: 0,
            progress: 1,
            completed: 2,
          };
          const diff = order[a.status] - order[b.status];
          if (diff !== 0) return diff;
          return a.dueDate.localeCompare(b.dueDate);
        }
        const dateCmp = a.dueDate.localeCompare(b.dueDate);
        if (dateCmp !== 0) return dateCmp;
        return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      });

      return {
        success: true,
        currentDate,
        summary: {
          totalTasks: workingTasks.length,
          matchingCount: matched.length,
          overdueCount: overdueTasks.length,
          dueTodayCount: dueTodayTasks.length,
          upcomingCount: upcomingTasks.length,
          completedCount: completedTasks.length,
          recurringCount: recurringTasks.length,
        },
        tasks: matched.map((t) => ({
          ...t,
          recurrence: t.recurrence || "none",
          isOverdue:
            t.status !== "completed" &&
            isValidIsoDate(t.dueDate) &&
            t.dueDate < currentDate,
          daysUntilDue: computeDayDelta(t.dueDate, currentDate),
        })),
      };
    }

    case "organize_tasks": {
      const focusArea =
        typeof args.focusArea === "string"
          ? args.focusArea.trim().toLowerCase()
          : "";

      const incomplete = workingTasks.filter((t) => {
        if (t.status === "completed") return false;
        if (focusArea) {
          return `${t.title} ${t.subject} ${t.notes}`
            .toLowerCase()
            .includes(focusArea);
        }
        return true;
      });

      const ranked = incomplete
        .slice()
        .sort((a, b) => {
          const aBucket =
            isValidIsoDate(a.dueDate) && a.dueDate < currentDate
              ? 0
              : a.dueDate === currentDate
                ? 1
                : 2;
          const bBucket =
            isValidIsoDate(b.dueDate) && b.dueDate < currentDate
              ? 0
              : b.dueDate === currentDate
                ? 1
                : 2;
          if (aBucket !== bBucket) return aBucket - bBucket;
          if (aBucket === 0) {
            // Overdue: prioritize highest priority first, then earliest due date
            const pDiff =
              PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
            if (pDiff !== 0) return pDiff;
            return a.dueDate.localeCompare(b.dueDate);
          }
          const dDiff = a.dueDate.localeCompare(b.dueDate);
          if (dDiff !== 0) return dDiff;
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        })
        .map((t, index) => {
          const delta = computeDayDelta(t.dueDate, currentDate);
          const urgency =
            delta !== null && delta < 0
              ? "overdue"
              : delta === 0
                ? "due_today"
                : "upcoming";
          return {
            rank: index + 1,
            id: t.id,
            title: t.title,
            subject: t.subject,
            dueDate: t.dueDate,
            priority: t.priority,
            status: t.status,
            recurrence: t.recurrence || "none",
            completedPercent: t.completedPercent ?? 0,
            urgency,
            daysUntilDue: delta,
          };
        });

      return {
        success: true,
        currentDate,
        totalIncomplete: ranked.length,
        organizedPlan: ranked,
      };
    }

    case "create_task": {
      const rawTitle =
        typeof args.title === "string" ? args.title.trim() : "";
      if (!rawTitle || rawTitle.length > 160) {
        return {
          success: false,
          error:
            "Validation failed: task title must be a non-empty string up to 160 characters.",
        };
      }

      const rawSubject =
        typeof args.subject === "string" && args.subject.trim()
          ? args.subject.trim().slice(0, 100)
          : "General Study";

      const rawDueDate =
        typeof args.dueDate === "string" ? args.dueDate.trim() : "";
      if (!isValidIsoDate(rawDueDate)) {
        return {
          success: false,
          error:
            "Validation failed: dueDate must be a valid calendar date in YYYY-MM-DD format.",
        };
      }

      const rawPriority =
        typeof args.priority === "string"
          ? args.priority.trim().toLowerCase()
          : "";
      if (!isValidPriority(rawPriority)) {
        return {
          success: false,
          error:
            "Validation failed: priority must be 'low', 'medium', or 'high'.",
        };
      }

      const rawStatus =
        typeof args.status === "string"
          ? args.status.trim().toLowerCase()
          : "pending";
      const safeStatus: TaskStatus =
        rawStatus === "progress" ? "progress" : "pending";

      let safeRecurrence: RecurrenceFrequency = "none";
      if (args.recurrence !== undefined) {
        const rawRecurrence =
          typeof args.recurrence === "string"
            ? args.recurrence.trim().toLowerCase()
            : "";
        if (!isValidRecurrence(rawRecurrence)) {
          return {
            success: false,
            error:
              "Validation failed: recurrence must be 'none', 'daily', 'weekly', 'biweekly', or 'monthly'.",
          };
        }
        safeRecurrence = rawRecurrence;
      }

      const rawNotes =
        typeof args.notes === "string" && args.notes.trim()
          ? args.notes.trim().slice(0, 1000)
          : "Created via MindStream AI Companion.";

      const newTask: TaskRecord = {
        id: randomUUID(),
        title: rawTitle,
        subject: rawSubject,
        dueDate: rawDueDate,
        priority: rawPriority,
        status: safeStatus,
        notes: rawNotes,
        completedPercent: safeStatus === "progress" ? 35 : 0,
        recurrence: safeRecurrence,
      };

      workingTasks.unshift(newTask);
      operations.push({ type: "create", task: newTask });

      return {
        success: true,
        message:
          safeRecurrence !== "none"
            ? `Recurring task "${newTask.title}" (${safeRecurrence}) created.`
            : `Task "${newTask.title}" created.`,
        task: newTask,
      };
    }

    case "update_task": {
      const taskId =
        typeof args.taskId === "string" ? args.taskId.trim() : "";
      const idx = workingTasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        return {
          success: false,
          error:
            "Validation failed: taskId was not found in the user's current tasks. Never invent task IDs; call list_tasks or ask the user for clarification.",
        };
      }

      const existing = workingTasks[idx];
      const updates: Partial<
        Pick<
          TaskRecord,
          | "title"
          | "subject"
          | "dueDate"
          | "priority"
          | "status"
          | "notes"
          | "completedPercent"
          | "nextMilestone"
          | "recurrence"
        >
      > = {};

      if (args.title !== undefined) {
        if (typeof args.title !== "string" || !args.title.trim()) {
          return {
            success: false,
            error: "Validation failed: title cannot be empty.",
          };
        }
        updates.title = args.title.trim().slice(0, 160);
      }

      if (args.subject !== undefined) {
        if (typeof args.subject !== "string" || !args.subject.trim()) {
          return {
            success: false,
            error: "Validation failed: subject cannot be empty.",
          };
        }
        updates.subject = args.subject.trim().slice(0, 100);
      }

      if (args.dueDate !== undefined) {
        const d = typeof args.dueDate === "string" ? args.dueDate.trim() : "";
        if (!isValidIsoDate(d)) {
          return {
            success: false,
            error:
              "Validation failed: dueDate must be a valid YYYY-MM-DD calendar date.",
          };
        }
        updates.dueDate = d;
      }

      if (args.priority !== undefined) {
        const p =
          typeof args.priority === "string"
            ? args.priority.trim().toLowerCase()
            : "";
        if (!isValidPriority(p)) {
          return {
            success: false,
            error:
              "Validation failed: priority must be 'low', 'medium', or 'high'.",
          };
        }
        updates.priority = p;
      }

      if (args.recurrence !== undefined) {
        const r =
          typeof args.recurrence === "string"
            ? args.recurrence.trim().toLowerCase()
            : "";
        if (!isValidRecurrence(r)) {
          return {
            success: false,
            error:
              "Validation failed: recurrence must be 'none', 'daily', 'weekly', 'biweekly', or 'monthly'.",
          };
        }
        updates.recurrence = r;
      }

      if (args.status !== undefined) {
        const s =
          typeof args.status === "string"
            ? args.status.trim().toLowerCase()
            : "";
        if (!isValidStatus(s)) {
          return {
            success: false,
            error:
              "Validation failed: status must be 'pending', 'progress', or 'completed'.",
          };
        }
        updates.status = s;
        if (args.completedPercent === undefined) {
          updates.completedPercent =
            s === "completed"
              ? 100
              : s === "progress"
                ? Math.max(existing.completedPercent ?? 0, 35)
                : 0;
        }
      }

      if (args.notes !== undefined) {
        if (typeof args.notes !== "string") {
          return {
            success: false,
            error: "Validation failed: notes must be a string.",
          };
        }
        updates.notes = args.notes.trim().slice(0, 1000);
      }

      if (args.completedPercent !== undefined) {
        if (
          typeof args.completedPercent !== "number" ||
          !Number.isFinite(args.completedPercent) ||
          args.completedPercent < 0 ||
          args.completedPercent > 100
        ) {
          return {
            success: false,
            error:
              "Validation failed: completedPercent must be a number between 0 and 100.",
          };
        }
        updates.completedPercent = Math.round(args.completedPercent);
      }

      if (Object.keys(updates).length === 0) {
        return {
          success: false,
          error:
            "Validation failed: specify at least one valid field to update.",
        };
      }

      const updated: TaskRecord = { ...existing, ...updates };
      workingTasks[idx] = updated;
      operations.push({ type: "update", taskId, updates });

      const effectiveRecurrence = updated.recurrence || "none";
      const nextDue =
        existing.status !== "completed" &&
        updated.status === "completed" &&
        effectiveRecurrence !== "none"
          ? computeNextRecurrenceDate(updated.dueDate, effectiveRecurrence)
          : null;

      return {
        success: true,
        message: nextDue
          ? `Task "${updated.title}" updated and completed. Next ${effectiveRecurrence} occurrence scheduled for ${nextDue}.`
          : `Task "${updated.title}" updated.`,
        previousTask: existing,
        updatedTask: updated,
        nextOccurrenceScheduled: nextDue
          ? {
              title: updated.title,
              dueDate: nextDue,
              recurrence: effectiveRecurrence,
            }
          : null,
      };
    }

    case "complete_task": {
      const taskId =
        typeof args.taskId === "string" ? args.taskId.trim() : "";
      const idx = workingTasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        return {
          success: false,
          error:
            "Validation failed: taskId was not found in the user's current tasks. Never invent task IDs.",
        };
      }

      const existing = workingTasks[idx];
      const updated: TaskRecord = {
        ...existing,
        status: "completed",
        completedPercent: 100,
      };
      workingTasks[idx] = updated;
      operations.push({ type: "complete", taskId });

      const effectiveRecurrence = updated.recurrence || "none";
      const nextDue =
        existing.status !== "completed" && effectiveRecurrence !== "none"
          ? computeNextRecurrenceDate(updated.dueDate, effectiveRecurrence)
          : null;

      return {
        success: true,
        message: nextDue
          ? `Task "${updated.title}" marked as completed. Next ${effectiveRecurrence} occurrence scheduled for ${nextDue}.`
          : `Task "${updated.title}" marked as completed.`,
        task: updated,
        nextOccurrenceScheduled: nextDue
          ? {
              title: updated.title,
              dueDate: nextDue,
              recurrence: effectiveRecurrence,
            }
          : null,
      };
    }

    case "request_delete_task": {
      const taskId =
        typeof args.taskId === "string" ? args.taskId.trim() : "";
      const existing = workingTasks.find((t) => t.id === taskId);
      if (!existing) {
        return {
          success: false,
          error:
            "Validation failed: taskId was not found in the user's current tasks. Never invent task IDs.",
        };
      }

      const pending: PendingTaskDelete = {
        taskId: existing.id,
        title: existing.title,
        subject: existing.subject,
        dueDate: existing.dueDate,
        priority: existing.priority,
      };
      ctx.setPendingDelete(pending);

      return {
        success: true,
        status: "confirmation_required",
        message:
          "Deletion requires explicit confirmation from the user. Ask the user to confirm deleting this exact task.",
        task: pending,
      };
    }

    case "confirm_delete_task": {
      const taskId =
        typeof args.taskId === "string" ? args.taskId.trim() : "";
      const idx = workingTasks.findIndex((t) => t.id === taskId);
      if (idx === -1) {
        return {
          success: false,
          error:
            "Validation failed: taskId was not found in the user's current tasks.",
        };
      }

      const existing = workingTasks[idx];
      if (!ctx.pendingDeleteTaskId || ctx.pendingDeleteTaskId !== taskId) {
        const pending: PendingTaskDelete = {
          taskId: existing.id,
          title: existing.title,
          subject: existing.subject,
          dueDate: existing.dueDate,
          priority: existing.priority,
        };
        ctx.setPendingDelete(pending);
        return {
          success: false,
          status: "confirmation_required",
          error:
            "Confirmation guard triggered: this task has not been confirmed for deletion yet. Ask the user to confirm deleting it first.",
          task: pending,
        };
      }

      workingTasks.splice(idx, 1);
      ctx.setPendingDelete(null);
      operations.push({
        type: "delete",
        taskId,
        title: existing.title,
      });

      return {
        success: true,
        message: `Task "${existing.title}" permanently deleted.`,
        deletedTask: existing,
      };
    }

    default:
      return {
        success: false,
        error: `Unknown tool: ${name}`,
      };
  }
}

export function buildTaskSystemInstruction(opts: {
  currentDate: string;
  tasks: TaskRecord[];
  pendingDeleteTask: TaskRecord | null;
}): string {
  const { currentDate, tasks, pendingDeleteTask } = opts;

  let dayOfWeek = "";
  if (isValidIsoDate(currentDate)) {
    dayOfWeek = new Date(`${currentDate}T12:00:00Z`).toLocaleDateString(
      "en-US",
      { weekday: "long", timeZone: "UTC" }
    );
  }

  return (
    "You are MindStream's AI Study Companion and Task Assistant.\n" +
    "You help students study smarter, organize academic workloads, and directly execute authorized task operations using your declared function tools.\n" +
    "The student's calendar is exclusively task-based: every task with a dueDate appears directly on that calendar date.\n\n" +
    `CURRENT_LOCAL_DATE: ${currentDate}${dayOfWeek ? ` (${dayOfWeek})` : ""}\n` +
    `CURRENT_TASKS_JSON: ${JSON.stringify(tasks)}\n` +
    `PENDING_DELETE_CONFIRMATION: ${pendingDeleteTask ? JSON.stringify(pendingDeleteTask) : "null"}\n\n` +
    "STRICT OPERATIONAL RULES:\n" +
    "1. NEVER invent task IDs or modify tasks not explicitly targeted by the user.\n" +
    "2. When asked to create, edit, complete, delete, retrieve, summarize, check overdue/upcoming items, or organize tasks, ALWAYS invoke the appropriate function tools—never just pretend you did it in text.\n" +
    "3. AMBIGUITY: If a user refers to a task vaguely (e.g. 'edit my essay' or 'delete the lab') and multiple tasks in CURRENT_TASKS_JSON could plausibly match, DO NOT call update_task, complete_task, request_delete_task, or confirm_delete_task. Ask the user a clear clarifying question listing the matching candidate titles, subjects, and due dates.\n" +
    "4. DELETE CONFIRMATION: Never delete a task immediately on the initial delete request. Call request_delete_task first and ask the user to confirm deleting that exact task (naming its title, subject, and due date). Only call confirm_delete_task when PENDING_DELETE_CONFIRMATION matches that exact taskId AND the user's latest message explicitly confirms deletion (e.g. 'yes', 'confirm', 'delete it'). If the user declines or says 'cancel', do not delete anything.\n" +
    "5. DATES: Resolve relative expressions like 'today', 'tomorrow', 'in 3 days', or 'next Monday' into strict YYYY-MM-DD format relative to CURRENT_LOCAL_DATE.\n" +
    "6. RECURRING TASKS: Tasks support recurrence ('none', 'daily', 'weekly', 'biweekly', 'monthly'). When asked to create or update a repeating task (e.g. 'every day', 'every Monday', 'every two weeks', 'monthly'), set recurrence accordingly and resolve the first dueDate in YYYY-MM-DD. Pass recurrence='none' to disable repeating. When a recurring task is completed, MindStream automatically schedules its next occurrence.\n" +
    "7. OVERDUE vs UPCOMING: Any incomplete task with dueDate < CURRENT_LOCAL_DATE is overdue. Use list_tasks or organize_tasks to compute exact counts and rankings.\n" +
    "8. RESPONSE STYLE: Keep responses clear, encouraging, concise, and formatted with clean Markdown bold and bulleted lists. Only confirm actions that actually returned success=true in tool responses."
  );
}
