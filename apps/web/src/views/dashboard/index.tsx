import Link from "next/link";
import { t, Trans } from "@lingui/core/macro";
import {
  TbLayoutKanban,
  TbChecklist,
  TbProgress,
  TbCircleCheck,
  TbArrowRight,
} from "react-icons/tb";

import { PageHead } from "~/components/PageHead";
import { api } from "~/utils/api";
import { useWorkspace } from "~/providers/workspace";

interface TaskSummary {
  publicId: string;
  title: string;
  dueDate: Date | null;
  labels: { name: string; colourCode: string }[];
}

interface BoardSummary {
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

function SummaryCard({
  icon,
  label,
  value,
  color,
  gradient,
  isLoading,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: string;
  gradient: string;
  isLoading: boolean;
}) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-light-200 bg-white p-4 shadow-sm transition-all duration-200 hover:shadow-md hover:border-light-300 dark:border-dark-300 dark:bg-dark-100 dark:hover:border-dark-400 sm:p-5">
      <div className={`absolute inset-0 opacity-[0.03] ${gradient}`} />
      <div className="relative flex items-center justify-between sm:items-start">
        <div className="space-y-1 sm:space-y-3">
          <p className="text-xs font-medium text-light-800 dark:text-dark-800 sm:text-sm">{label}</p>
          {isLoading ? (
            <div className="h-8 w-16 animate-pulse rounded-lg bg-light-200 dark:bg-dark-200 sm:h-10 sm:w-20" />
          ) : (
            <p className="text-2xl font-bold tracking-tight text-light-1000 dark:text-dark-1000 sm:text-4xl">
              {value.toLocaleString()}
            </p>
          )}
        </div>
        <div className={`rounded-lg p-2 sm:rounded-xl sm:p-3 ${color} transition-transform duration-200 group-hover:scale-110`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

function TaskItem({
  task,
  color,
}: {
  task: TaskSummary;
  color: "blue" | "amber";
}) {
  const dotColor = color === "blue" ? "bg-blue-400" : "bg-amber-400";
  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-light-50 px-2.5 py-2 text-[13px] dark:bg-dark-200/60 sm:py-1.5 sm:text-sm">
      <span className={`mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full ${dotColor} sm:mt-[8px]`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-light-950 dark:text-dark-950">
          {task.title}
        </span>
        {task.labels.length > 0 && (
          <span className="mt-0.5 flex flex-wrap gap-1">
            {task.labels.map((label) => (
              <span
                key={label.name}
                className="inline-block rounded px-1.5 py-0 text-[10px] font-medium leading-4"
                style={{
                  backgroundColor: `${label.colourCode}18`,
                  color: label.colourCode,
                }}
              >
                {label.name}
              </span>
            ))}
          </span>
        )}
      </span>
    </div>
  );
}

function TaskSection({
  title,
  icon,
  tasks,
  color,
}: {
  title: React.ReactNode;
  icon: React.ReactNode;
  tasks: TaskSummary[];
  color: "blue" | "amber";
}) {
  if (tasks.length === 0) return null;
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-light-800 dark:text-dark-800">
        {icon}
        {title} <span className="font-normal text-light-700 dark:text-dark-700">({tasks.length})</span>
      </div>
      <div className="space-y-1">
        {tasks.map((task) => (
          <TaskItem key={task.publicId} task={task} color={color} />
        ))}
      </div>
    </div>
  );
}

function BoardCard({
  board,
}: {
  board: BoardSummary;
}) {
  const totalPending = board.todo + board.inProgress;
  const totalTasks = board.todo + board.inProgress + board.done;
  const completionPercent = totalTasks > 0 ? Math.round((board.done / totalTasks) * 100) : 0;

  return (
    <Link
      href={`/boards/${board.publicId}`}
      className="group block overflow-hidden rounded-xl border border-light-200 bg-white shadow-sm transition-all duration-200 hover:shadow-md hover:border-light-300 dark:border-dark-300 dark:bg-dark-100 dark:hover:border-dark-400"
    >
      {/* Header */}
      <div className="p-3 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-light-1000 transition-colors group-hover:text-primary-600 dark:text-dark-1000 dark:group-hover:text-primary-400 sm:text-lg">
            {board.name}
          </h3>
          <div className="flex flex-shrink-0 items-center gap-1 rounded-full bg-light-100 px-2 py-0.5 text-xs font-medium text-light-900 dark:bg-dark-300 dark:text-dark-900">
            <TbLayoutKanban size={12} />
            {totalTasks}
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-light-800 dark:text-dark-800"><Trans>Progress</Trans></span>
            <span className="font-medium text-light-950 dark:text-dark-950">{completionPercent}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-light-200 dark:bg-dark-300">
            <div
              className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        {/* Stats row */}
        <div className="mt-3 flex items-center gap-3 text-xs sm:text-sm">
          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <TbChecklist size={14} className="flex-shrink-0" />
            <span className="font-medium">{board.todo}</span>
          </span>
          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
            <TbProgress size={14} className="flex-shrink-0" />
            <span className="font-medium">{board.inProgress}</span>
          </span>
          <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
            <TbCircleCheck size={14} className="flex-shrink-0" />
            <span className="font-medium">{board.done}</span>
          </span>
          <span className="ml-auto flex items-center gap-1 text-light-800 transition-colors group-hover:text-primary-600 dark:text-dark-700 dark:group-hover:text-primary-400">
            <Trans>Open</Trans>
            <TbArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>

      {/* Tasks preview */}
      <div className="border-t border-light-200 p-3 dark:border-dark-300 sm:p-4">
        {totalPending === 0 ? (
          <div className="flex items-center justify-center gap-2 py-1 text-center">
            <TbCircleCheck size={18} className="text-green-500 dark:text-green-400" />
            <p className="text-sm font-medium text-green-600 dark:text-green-400">
              <Trans>All caught up!</Trans>
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <TaskSection
              title={<Trans>In Progress</Trans>}
              icon={<TbProgress size={12} className="text-blue-500 dark:text-blue-400" />}
              tasks={board.tasks.inProgress}
              color="blue"
            />
            <TaskSection
              title={<Trans>To Do</Trans>}
              icon={<TbChecklist size={12} className="text-amber-500 dark:text-amber-400" />}
              tasks={board.tasks.todo}
              color="amber"
            />
          </div>
        )}
      </div>
    </Link>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Stats skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl bg-light-100 dark:bg-dark-200 sm:h-28"
          />
        ))}
      </div>
      {/* Boards skeleton */}
      <div>
        <div className="mb-3 h-6 w-20 animate-pulse rounded-lg bg-light-100 dark:bg-dark-200 sm:mb-4 sm:h-7 sm:w-24" />
        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl bg-light-100 dark:bg-dark-200 sm:h-48"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DashboardView() {
  const { workspace } = useWorkspace();

  const { data: boards, isLoading } =
    api.dashboard.boards.useQuery(
      { workspacePublicId: workspace.publicId },
      { enabled: !!workspace.publicId },
    );

  const summary = boards
    ? {
        totalBoards: boards.length,
        totalTodo: boards.reduce((sum, b) => sum + b.todo, 0),
        totalInProgress: boards.reduce((sum, b) => sum + b.inProgress, 0),
        totalDone: boards.reduce((sum, b) => sum + b.done, 0),
      }
    : null;

  return (
    <>
      <PageHead title={t`Dashboard | kan.bn`} />
      <div className="h-full overflow-y-auto p-4 sm:p-6">
        {/* Header */}
        <div className="mb-5 sm:mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-light-1000 dark:text-dark-1000 sm:text-3xl">
            <Trans>Dashboard</Trans>
          </h1>
          <p className="mt-0.5 text-sm text-light-800 dark:text-dark-800 sm:mt-1 sm:text-base">
            <Trans>Overview of all your boards and tasks</Trans>
          </p>
        </div>

        {isLoading ? (
          <LoadingSkeleton />
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {/* Summary Cards - 2x2 on mobile, 4 columns on desktop */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <SummaryCard
                icon={
                  <TbLayoutKanban
                    size={20}
                    className="text-purple-600 dark:text-purple-400 sm:h-6 sm:w-6"
                  />
                }
                label={t`Total Boards`}
                value={summary?.totalBoards ?? 0}
                color="bg-purple-100 dark:bg-purple-900/30"
                gradient="bg-gradient-to-br from-purple-500 to-purple-700"
                isLoading={false}
              />
              <SummaryCard
                icon={
                  <TbChecklist
                    size={20}
                    className="text-amber-600 dark:text-amber-400 sm:h-6 sm:w-6"
                  />
                }
                label={t`To Do`}
                value={summary?.totalTodo ?? 0}
                color="bg-amber-100 dark:bg-amber-900/30"
                gradient="bg-gradient-to-br from-amber-500 to-orange-600"
                isLoading={false}
              />
              <SummaryCard
                icon={
                  <TbProgress
                    size={20}
                    className="text-blue-600 dark:text-blue-400 sm:h-6 sm:w-6"
                  />
                }
                label={t`In Progress`}
                value={summary?.totalInProgress ?? 0}
                color="bg-blue-100 dark:bg-blue-900/30"
                gradient="bg-gradient-to-br from-blue-500 to-blue-700"
                isLoading={false}
              />
              <SummaryCard
                icon={
                  <TbCircleCheck
                    size={20}
                    className="text-green-600 dark:text-green-400 sm:h-6 sm:w-6"
                  />
                }
                label={t`Done`}
                value={summary?.totalDone ?? 0}
                color="bg-green-100 dark:bg-green-900/30"
                gradient="bg-gradient-to-br from-green-500 to-emerald-600"
                isLoading={false}
              />
            </div>

            {/* Board Cards */}
            {boards && boards.length > 0 ? (
              <div>
                <div className="mb-3 flex items-center justify-between sm:mb-4">
                  <h2 className="text-lg font-semibold text-light-1000 dark:text-dark-1000 sm:text-xl">
                    <Trans>Boards</Trans>
                  </h2>
                  <span className="rounded-full bg-light-200 px-2 py-0.5 text-xs font-medium text-light-900 dark:bg-dark-300 dark:text-dark-900">
                    {boards.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {boards.map((board) => (
                    <BoardCard
                      key={board.publicId}
                      board={board}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-light-300 bg-light-50/50 px-6 py-10 text-center dark:border-dark-400 dark:bg-dark-100/50 sm:px-8 sm:py-12">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-100 dark:bg-primary-900/30 sm:mb-4 sm:h-16 sm:w-16 sm:rounded-2xl">
                  <TbLayoutKanban
                    size={24}
                    className="text-primary-600 dark:text-primary-400 sm:h-8 sm:w-8"
                  />
                </div>
                <h3 className="mb-1.5 text-base font-semibold text-light-900 dark:text-dark-900 sm:mb-2 sm:text-lg">
                  <Trans>No boards yet</Trans>
                </h3>
                <p className="max-w-xs text-sm text-light-600 dark:text-dark-600 sm:max-w-sm">
                  <Trans>Create your first board to start organizing your tasks and projects.</Trans>
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
