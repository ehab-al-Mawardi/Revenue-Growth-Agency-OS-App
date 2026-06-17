import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import {
  Users,
  FolderKanban,
  ListTodo,
  Bot,
} from "lucide-react";

interface DashboardPageProps {
  params: { locale: string };
}

const stats = [
  {
    key: "activeClients",
    icon: Users,
    value: "—",
    color: "text-blue-600 dark:text-blue-400",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
  },
  {
    key: "activeProjects",
    icon: FolderKanban,
    value: "—",
    color: "text-emerald-600 dark:text-emerald-400",
    bgColor: "bg-emerald-100 dark:bg-emerald-900/30",
  },
  {
    key: "pendingTasks",
    icon: ListTodo,
    value: "—",
    color: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-100 dark:bg-amber-900/30",
  },
  {
    key: "activeAgents",
    icon: Bot,
    value: "—",
    color: "text-purple-600 dark:text-purple-400",
    bgColor: "bg-purple-100 dark:bg-purple-900/30",
  },
] as const;

export default function DashboardPage({ params }: DashboardPageProps) {
  const locale = params.locale as Locale;
  const dict = getDictionary(locale);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-foreground">
          {dict.dashboard.welcome}
        </h2>
        <p className="text-muted-foreground mt-1">
          {dict.dashboard.subtitle}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.key}
              className="rounded-lg border border-border bg-card p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className={`rounded-lg p-2 ${stat.bgColor}`}>
                  <Icon className={`h-5 w-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {dict.dashboard.stats[stat.key]}
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {stat.value}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Placeholder Notice */}
      <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Bot className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-lg font-semibold text-foreground">
          {dict.dashboard.title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
          {dict.dashboard.placeholder}
        </p>
      </div>
    </div>
  );
}
