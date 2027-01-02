import type { FC } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, Boxes, FileClock, Settings } from "lucide-react";

interface AdminSubpageHeaderProps {
  activeSection: "inventory" | "settings" | "audit" | "telegram";
  eyebrow: string;
  title: string;
  subtitle: string;
}

const SUB_LINKS = [
  { id: "inventory", href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { id: "settings", href: "/admin/settings", label: "Settings", icon: Settings },
  { id: "audit", href: "/admin/audit", label: "Audit Log", icon: FileClock },
  { id: "telegram", href: "/admin/telegram", label: "Telegram", icon: Bot },
] as const;

export const AdminSubpageHeader: FC<AdminSubpageHeaderProps> = ({
  activeSection,
  eyebrow,
  title,
  subtitle,
}) => {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface-raised/90 px-4 py-4 backdrop-blur-sm sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-muted hover:text-ink"
          >
            <ArrowLeft size={13} />
            <span>Back to Command Center</span>
          </Link>
          <p className="eyebrow mt-2 text-muted">{eyebrow}</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight uppercase text-ink">
            {title}
          </h1>
          <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
        </div>

        <nav aria-label="Owner operations navigation" className="flex flex-wrap gap-1.5">
          {SUB_LINKS.map((item) => {
            const LinkIcon = item.icon;
            const isActive = item.id === activeSection;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  isActive
                    ? "border-cinematic-bg bg-cinematic-bg text-cinematic-text"
                    : "border-line bg-surface text-muted hover:border-ink hover:text-ink"
                }`}
              >
                <LinkIcon size={12} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
