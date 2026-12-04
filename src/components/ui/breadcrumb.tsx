import Link from "next/link";
import { Fragment } from "react";

export interface Crumb {
  label: string;
  href?: string;
}

/** "← Lobby / Station" trail. The last crumb is the current page. */
export function Breadcrumb({ items, tone = "accent" }: { items: Crumb[]; tone?: "accent" | "danger" }) {
  const currentClass = tone === "danger" ? "text-danger" : "text-accent";
  return (
    <nav aria-label="Breadcrumb" className="ui-panel ui-panel--inset flex min-h-[44px] items-center gap-2 px-4 py-2 text-[12px]">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <Fragment key={`${item.label}-${index}`}>
            {index > 0 ? (
              <span aria-hidden="true" className="text-ink-faint">
                /
              </span>
            ) : null}
            {item.href && !isLast ? (
              <Link href={item.href} className="text-ink-muted transition-colors hover:text-accent">
                {index === 0 ? `← ${item.label}` : item.label}
              </Link>
            ) : (
              <span aria-current={isLast ? "page" : undefined} className={isLast ? currentClass : "text-ink-muted"}>
                {item.label}
              </span>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}
