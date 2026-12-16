"use client";

import React, { useState } from "react";
import cn from "../cn";

export interface TabStep {
  title: string;
  count?: any;
  icon?: React.ReactNode;
  component: React.ReactNode;
}

export interface TabsProps {
  steps: TabStep[];
  onChange?: (activeTab: number) => void;
}

const DynamicTabs = ({ steps, onChange }: TabsProps) => {
  const [activeTab, setActiveTab] = useState<number>(0);

  const selectTab = (index: number) => {
    setActiveTab(index);
    onChange?.(index);
  };

  return (
    <div className="w-full">
      {/* Tab Headers */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar select-none mb-8">
        {steps.map((step, index) => {
          const isActive = activeTab === index;
          return (
            <button
              key={index}
              type="button"
              onClick={() => selectTab(index)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-all flex items-center gap-2.5 cursor-pointer",
                isActive
                  ? "bg-[#0ea5e9] text-white shadow-sm shadow-sky-500/20"
                  : "bg-white text-slate-600 hover:text-slate-900 border border-slate-200/80 hover:bg-slate-50 shadow-sm"
              )}
            >
              {/* Icon render ho raha hai yahan */}
              {step.icon && <span className="text-lg">{step.icon}</span>}
              <span>{step.title} {step.count !== undefined && `(${step.count})`}</span>
            </button>
          );
        })}
      </div>

      {/* Content Area - Simple Fade effect using Tailwind */}
      <div className="transition-all duration-300 ease-in-out cursor-pointer">
        {steps.map((step, index) => (
          <div
            key={index}
            className={`${
              activeTab === index
                ? "opacity-100"
                : "hidden opacity-0 translate-y-2"
            } transition-all duration-500`}
          >
            {step.component}
          </div>
        ))}
      </div>
    </div>
  );
};

export default DynamicTabs;
