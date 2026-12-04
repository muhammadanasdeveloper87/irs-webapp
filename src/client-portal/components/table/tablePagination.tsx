"use client";

import React from "react";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";

export interface TablePaginationProps {
  count?: number;
  fetchList?: (params: any, rowsPerPage: number, page: number) => void;
  page?: number;
  rowsPerPage?: number;
  onPageChange?: (page: number) => void;
  currentCount?: number;
  itemLabel?: string;
}

export default function TablePagination({
  count = 0,
  fetchList,
  page: controlledPage,
  rowsPerPage: controlledRowsPerPage = 7,
  onPageChange,
  currentCount = 0,
  itemLabel = "jobs",
}: TablePaginationProps) {
  const [internalPage, setInternalPage] = React.useState(0);

  const currentPage = controlledPage !== undefined ? controlledPage : internalPage;
  const currentPerPage = controlledRowsPerPage;

  const totalPages = Math.max(1, Math.ceil(count / currentPerPage));

  const handlePageClick = (p: number) => {
    if (p < 0 || p >= totalPages) return;
    if (controlledPage === undefined) {
      setInternalPage(p);
    }
    if (onPageChange) {
      onPageChange(p);
    }
    if (fetchList) {
      fetchList({}, currentPerPage, p);
    }
  };

  const startItem = count === 0 ? 0 : currentPage * currentPerPage + 1;
  const endItem = Math.min(count, (currentPage + 1) * currentPerPage);
  const displayEnd = currentCount > 0 ? Math.min(count, startItem + currentCount - 1) : endItem;

  const pages: number[] = [];
  const maxPagesToShow = 5;
  let startP = Math.max(0, currentPage - Math.floor(maxPagesToShow / 2));
  let endP = Math.min(totalPages - 1, startP + maxPagesToShow - 1);
  if (endP - startP + 1 < maxPagesToShow) {
    startP = Math.max(0, endP - maxPagesToShow + 1);
  }
  for (let i = startP; i <= endP; i++) {
    pages.push(i);
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-6 px-1">
      <p className="text-sm text-slate-500 font-medium">
        Showing {startItem}–{displayEnd} of {count} {itemLabel}
      </p>

      <div className="flex items-center gap-1.5 self-end sm:self-auto">
        <button
          type="button"
          onClick={() => handlePageClick(currentPage - 1)}
          disabled={currentPage === 0}
          aria-label="Previous page"
          className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none shadow-sm transition-colors cursor-pointer"
        >
          <HiChevronLeft className="w-4 h-4" />
        </button>

        {pages.map((p) => {
          const isActive = currentPage === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => handlePageClick(p)}
              className={`w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#0ea5e9] text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {p + 1}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => handlePageClick(currentPage + 1)}
          disabled={currentPage >= totalPages - 1}
          aria-label="Next page"
          className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none shadow-sm transition-colors cursor-pointer"
        >
          <HiChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
