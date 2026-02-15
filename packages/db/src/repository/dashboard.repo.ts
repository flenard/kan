import { sql } from "drizzle-orm";

import type { dbClient } from "@kan/db/client";

export interface DashboardSummary {
  totalBoards: number;
  totalTodo: number;
  totalInProgress: number;
  totalDone: number;
}

export interface BoardSummary {
  id: number;
  publicId: string;
  name: string;
  slug: string;
  todo: number;
  inProgress: number;
  done: number;
  tasks: {
    todo: TaskSummary[];
    inProgress: TaskSummary[];
  };
}

export interface TaskSummary {
  publicId: string;
  title: string;
  dueDate: Date | null;
  labels: { name: string; colourCode: string }[];
}

export const getSummary = async (
  db: dbClient,
  workspaceId: number,
): Promise<DashboardSummary> => {
  // Count all boards and categorize cards by list position:
  // - First list (index 0) = To Do
  // - Middle lists = In Progress
  // - Last list = Done
  const result = await db.execute(sql`
    WITH board_list_counts AS (
      SELECT
        b.id as board_id,
        COUNT(DISTINCT l.id) as list_count
      FROM board b
      LEFT JOIN list l ON l."boardId" = b.id AND l."deletedAt" IS NULL
      WHERE b."workspaceId" = ${workspaceId}
        AND b."deletedAt" IS NULL
        AND b.type = 'regular'
      GROUP BY b.id
    ),
    categorized_cards AS (
      SELECT
        c.id,
        b.id as board_id,
        l.index as list_index,
        blc.list_count,
        CASE
          WHEN l.index = 0 THEN 'todo'
          WHEN blc.list_count > 1 AND l.index = blc.list_count - 1 THEN 'done'
          ELSE 'inProgress'
        END as category
      FROM card c
      JOIN list l ON c."listId" = l.id AND l."deletedAt" IS NULL
      JOIN board b ON l."boardId" = b.id
      JOIN board_list_counts blc ON blc.board_id = b.id
      WHERE b."workspaceId" = ${workspaceId}
        AND b."deletedAt" IS NULL
        AND b.type = 'regular'
        AND c."deletedAt" IS NULL
    )
    SELECT
      (SELECT COUNT(DISTINCT id) FROM board WHERE "workspaceId" = ${workspaceId} AND "deletedAt" IS NULL AND type = 'regular') as total_boards,
      (SELECT COALESCE(SUM(CASE WHEN category = 'todo' THEN 1 ELSE 0 END), 0) FROM categorized_cards) as total_todo,
      (SELECT COALESCE(SUM(CASE WHEN category = 'inProgress' THEN 1 ELSE 0 END), 0) FROM categorized_cards) as total_in_progress,
      (SELECT COALESCE(SUM(CASE WHEN category = 'done' THEN 1 ELSE 0 END), 0) FROM categorized_cards) as total_done
  `);

  const row = result.rows[0] as {
    total_boards: string;
    total_todo: string;
    total_in_progress: string;
    total_done: string;
  } | undefined;

  return {
    totalBoards: parseInt(row?.total_boards ?? "0", 10),
    totalTodo: parseInt(row?.total_todo ?? "0", 10),
    totalInProgress: parseInt(row?.total_in_progress ?? "0", 10),
    totalDone: parseInt(row?.total_done ?? "0", 10),
  };
};

export const getBoardsSummary = async (
  db: dbClient,
  workspaceId: number,
): Promise<BoardSummary[]> => {
  // Single optimized query to get boards with card counts and recent tasks
  // Categorizes by list position: first = todo, last = done, middle = inProgress
  const result = await db.execute(sql`
    WITH board_list_info AS (
      SELECT
        b.id as board_id,
        b."publicId",
        b.name,
        b.slug,
        COUNT(DISTINCT l.id) as list_count
      FROM board b
      LEFT JOIN list l ON l."boardId" = b.id AND l."deletedAt" IS NULL
      WHERE b."workspaceId" = ${workspaceId}
        AND b."deletedAt" IS NULL
        AND b.type = 'regular'
      GROUP BY b.id, b."publicId", b.name, b.slug
    ),
    card_categories AS (
      SELECT
        c.id as card_id,
        c."publicId" as card_public_id,
        c.title,
        c."dueDate",
        c.index as card_index,
        bli.board_id,
        bli."publicId" as board_public_id,
        bli.name as board_name,
        bli.slug as board_slug,
        bli.list_count,
        l.index as list_index,
        CASE
          WHEN l.index = 0 THEN 'todo'
          WHEN bli.list_count > 1 AND l.index = bli.list_count - 1 THEN 'done'
          ELSE 'inProgress'
        END as category
      FROM card c
      JOIN list l ON c."listId" = l.id AND l."deletedAt" IS NULL
      JOIN board_list_info bli ON bli.board_id = l."boardId"
      WHERE c."deletedAt" IS NULL
    ),
    board_counts AS (
      SELECT
        board_id,
        board_public_id,
        board_name,
        board_slug,
        COALESCE(SUM(CASE WHEN category = 'todo' THEN 1 ELSE 0 END), 0) as todo_count,
        COALESCE(SUM(CASE WHEN category = 'inProgress' THEN 1 ELSE 0 END), 0) as in_progress_count,
        COALESCE(SUM(CASE WHEN category = 'done' THEN 1 ELSE 0 END), 0) as done_count
      FROM card_categories
      GROUP BY board_id, board_public_id, board_name, board_slug
    ),
    ranked_tasks AS (
      SELECT
        cc.*,
        ROW_NUMBER() OVER (PARTITION BY cc.board_id, cc.category ORDER BY cc.card_index) as rn
      FROM card_categories cc
      WHERE cc.category IN ('todo', 'inProgress')
    ),
    tasks_with_labels AS (
      SELECT
        rt.board_id,
        rt.category,
        rt.card_public_id,
        rt.title,
        rt."dueDate",
        COALESCE(
          json_agg(
            json_build_object('name', lb.name, 'colourCode', lb."colourCode")
          ) FILTER (WHERE lb.id IS NOT NULL),
          '[]'::json
        ) as labels
      FROM ranked_tasks rt
      LEFT JOIN _card_labels cl ON cl."cardId" = rt.card_id
      LEFT JOIN label lb ON lb.id = cl."labelId"
      WHERE rt.rn <= 3
      GROUP BY rt.board_id, rt.category, rt.card_public_id, rt.title, rt."dueDate", rt.rn
      ORDER BY rt.board_id, rt.category, rt.rn
    )
    SELECT
      bli.board_id as id,
      bli."publicId" as "publicId",
      bli.name,
      bli.slug,
      COALESCE(bc.todo_count, 0) as todo_count,
      COALESCE(bc.in_progress_count, 0) as in_progress_count,
      COALESCE(bc.done_count, 0) as done_count,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'publicId', t.card_public_id,
          'title', t.title,
          'dueDate', t."dueDate",
          'labels', t.labels
        )) FROM tasks_with_labels t WHERE t.board_id = bli.board_id AND t.category = 'todo'),
        '[]'::json
      ) as todo_tasks,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'publicId', t.card_public_id,
          'title', t.title,
          'dueDate', t."dueDate",
          'labels', t.labels
        )) FROM tasks_with_labels t WHERE t.board_id = bli.board_id AND t.category = 'inProgress'),
        '[]'::json
      ) as in_progress_tasks
    FROM board_list_info bli
    LEFT JOIN board_counts bc ON bc.board_id = bli.board_id
    ORDER BY bli.name
  `);

  return result.rows.map((row: any) => ({
    id: parseInt(row.id, 10),
    publicId: row.publicId,
    name: row.name,
    slug: row.slug,
    todo: parseInt(row.todo_count, 10),
    inProgress: parseInt(row.in_progress_count, 10),
    done: parseInt(row.done_count, 10),
    tasks: {
      todo: row.todo_tasks || [],
      inProgress: row.in_progress_tasks || [],
    },
  }));
};
