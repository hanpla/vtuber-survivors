import type { ReactNode } from "react";

import styles from "./screen-header.module.css";

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

export function ScreenHeader({ title, subtitle, action }: ScreenHeaderProps) {
  return (
    <header className={styles.header}>
      <div>
        <h1 className="screen-title">{title}</h1>
        {subtitle !== undefined && (
          <p className="screen-subtitle">{subtitle}</p>
        )}
      </div>
      {action}
    </header>
  );
}
