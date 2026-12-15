"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type SettingsTab = {
  id: string;
  label: string;
  hint?: string;
  content: ReactNode;
};

type AdminSettingsTabsProps = {
  tabs: SettingsTab[];
  initialTab?: string;
};

export function AdminSettingsTabs({ tabs, initialTab }: AdminSettingsTabsProps) {
  const [active, setActive] = useState(() =>
    tabs.some((tab) => tab.id === initialTab) ? initialTab! : tabs[0].id,
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeTab = tabs.find((tab) => tab.id === active) ?? tabs[0];

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    setActive(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <>
      <input type="hidden" name="tab" value={active} />
      <div className="admin-settings-board">
        <div className="admin-settings-board-head">
          <div className="admin-settings-tabs" role="tablist" aria-label="基础配置分组">
            {tabs.map((tab, index) => (
              <button
                key={tab.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`settings-tab-${tab.id}`}
                aria-selected={tab.id === active}
                aria-controls={`settings-panel-${tab.id}`}
                tabIndex={tab.id === active ? 0 : -1}
                className="admin-settings-tab"
                onClick={() => setActive(tab.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {activeTab.hint ? (
            <span className="admin-settings-hint admin-settings-board-hint">
              {activeTab.hint}
            </span>
          ) : null}
        </div>
        {tabs.map((tab) => (
          <section
            key={tab.id}
            role="tabpanel"
            id={`settings-panel-${tab.id}`}
            aria-labelledby={`settings-tab-${tab.id}`}
            className="admin-settings-panel"
            hidden={tab.id !== active}
          >
            {tab.content}
          </section>
        ))}
      </div>
    </>
  );
}