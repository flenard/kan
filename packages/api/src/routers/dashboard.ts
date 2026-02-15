import { TRPCError } from "@trpc/server";
import { z } from "zod";

import * as dashboardRepo from "@kan/db/repository/dashboard.repo";
import * as workspaceRepo from "@kan/db/repository/workspace.repo";

import { createTRPCRouter, protectedProcedure } from "../trpc";
import { assertUserInWorkspace } from "../utils/auth";

export const dashboardRouter = createTRPCRouter({
  summary: protectedProcedure
    .input(
      z.object({
        workspacePublicId: z.string().min(12),
      }),
    )
    .output(
      z.object({
        totalBoards: z.number(),
        totalTodo: z.number(),
        totalInProgress: z.number(),
        totalDone: z.number(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.user?.id;

      if (!userId)
        throw new TRPCError({
          message: `User not authenticated`,
          code: "UNAUTHORIZED",
        });

      const workspace = await workspaceRepo.getByPublicId(
        ctx.db,
        input.workspacePublicId,
      );

      if (!workspace)
        throw new TRPCError({
          message: `Workspace with public ID ${input.workspacePublicId} not found`,
          code: "NOT_FOUND",
        });

      await assertUserInWorkspace(ctx.db, userId, workspace.id);

      return dashboardRepo.getSummary(ctx.db, workspace.id);
    }),

  boards: protectedProcedure
    .input(
      z.object({
        workspacePublicId: z.string().min(12),
      }),
    )
    .output(
      z.array(
        z.object({
          id: z.number(),
          publicId: z.string(),
          name: z.string(),
          slug: z.string(),
          todo: z.number(),
          inProgress: z.number(),
          done: z.number(),
          tasks: z.object({
            todo: z.array(
              z.object({
                publicId: z.string(),
                title: z.string(),
                dueDate: z.coerce.date().nullable(),
                labels: z.array(
                  z.object({
                    name: z.string(),
                    colourCode: z.string(),
                  }),
                ),
              }),
            ),
            inProgress: z.array(
              z.object({
                publicId: z.string(),
                title: z.string(),
                dueDate: z.coerce.date().nullable(),
                labels: z.array(
                  z.object({
                    name: z.string(),
                    colourCode: z.string(),
                  }),
                ),
              }),
            ),
          }),
        }),
      ),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.user?.id;

      if (!userId)
        throw new TRPCError({
          message: `User not authenticated`,
          code: "UNAUTHORIZED",
        });

      const workspace = await workspaceRepo.getByPublicId(
        ctx.db,
        input.workspacePublicId,
      );

      if (!workspace)
        throw new TRPCError({
          message: `Workspace with public ID ${input.workspacePublicId} not found`,
          code: "NOT_FOUND",
        });

      await assertUserInWorkspace(ctx.db, userId, workspace.id);

      return dashboardRepo.getBoardsSummary(ctx.db, workspace.id);
    }),
});
