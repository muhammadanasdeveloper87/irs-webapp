import React from "react";
import { AvatarGroup } from "../Avatar";
import Badge from "../Badge";
import TablePagination from "../table/tablePagination";

export interface TableProps<T = any> {
  tableHeader?: string[];
  verifyParam?: (keyof any | string)[];
  data?: any[];
  heading?: string;
  isLoading?: boolean;
  extraColumnFeilds?: string[];
  extraColumn?: ((props: { id: any; index: number }) => React.ReactNode)[] | React.ReactNode[];
  extraColumnParams?: any;
  Action?: (props: { id: any; index: number }) => React.ReactNode;
  actionProps?: Object;
  actionText?: string;
  AddRow?: React.ComponentType<any>;
  
  // Pagination props types
  count?: number;
  page?: number;
  rowsPerPage?: number;
  onPageChange?: (page: number) => void;
  Pagination?: boolean | React.ComponentType<any>;
  fetchList?: () => void;
  itemLabel?: string;
}

export default function DynamicTable({
  tableHeader = [],
  verifyParam = [],
  data = [],
  heading = "",
  isLoading = false,
  extraColumnFeilds = [],
  extraColumn = [],
  extraColumnParams = null,
  Action = null,
  actionProps = {},
  actionText = "Actions",
  AddRow = null,

  // Pagination props
  count = 0,
  page = 0,
  rowsPerPage = 10,
  onPageChange = () => {},
  Pagination = null,
  fetchList,
  itemLabel = "jobs",
} : TableProps<any>) {
  return (
    <div className="w-full">
      {heading && (
        <h2 className="text-xl font-medium mb-4 px-2 text-slate-900">
          {heading}
        </h2>
      )}

      <div className="relative bg-white shadow-sm rounded-3xl border border-slate-200/80 max-h-[75vh] overflow-auto">

        <table className="w-full text-left border-collapse">
          <thead style={{ position: "sticky", top: 0, zIndex: 10 }} className="bg-slate-50">
            <tr className="border-b border-slate-100 bg-slate-50/70">

              {tableHeader.map((col, i) => (
                <th
                  key={i}
                  className="py-4 px-6 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap"
                >
                  {col}
                </th>
              ))}

              {extraColumnFeilds?.map((col, i) => (
                <th
                  key={i}
                  className="py-4 px-6 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap"
                >
                  {col}
                </th>
              ))}

              {Action && (
                <th className="py-4 px-6 text-[11px] font-bold tracking-wider text-slate-400 uppercase text-right whitespace-nowrap">
                  {actionText}
                </th>
              )}

            </tr>
          </thead>
          {!isLoading && (
            <tbody className="divide-y divide-slate-100">

              {AddRow && <AddRow />}

              {data?.map((item, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="hover:bg-slate-50/70 transition-colors group cursor-pointer"
                >

                  {verifyParam.map((field, colIndex) => (
                    <td
                      key={colIndex}
                      className="py-4 px-6 text-sm text-slate-700 font-medium whitespace-nowrap"
                    >
                      {field == "type" ? (
                        <Badge variant="type">{item[field]}</Badge>
                      ) : field == "status" ? (
                        <Badge variant="status">{item[field]}</Badge>
                      ) : field == "condition" ? (
                        <Badge variant="condition">{item[field]}</Badge>
                      ) : field == "roofSystem" ? (
                        <Badge variant="roofSystem">{item[field]}</Badge>
                      ) : field == "assigned" ? (<div>
                         <AvatarGroup people={item[field]} />
                      </div>
                      ) : field == "reference" ? (
                         <span className="font-bold text-slate-900">{item[field]}</span>
                      ) : field == "updated" ? (
                         <span className="text-slate-500 text-xs">{item[field]}</span>
                      ) : (
                        <span className="text-slate-700">
                          {item[field]}
                        </span>
                      )}
                    </td>
                  ))}

                  {extraColumnParams &&
                    extraColumn.map((Component, i) => (
                      <td
                        key={i}
                        className="py-4 px-6 text-sm text-slate-700 whitespace-nowrap"
                      >
                        {Component({ id: item, index: rowIndex })}
                      </td>
                    ))}

                  {Action && (
                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      {item?.is_delete ? (
                        <span className="text-rose-600 font-medium">
                          Deleted
                        </span>
                      ) : (
                        <Action
                          id={item}
                          index={rowIndex}
                          {...actionProps}
                        />
                      )}
                    </td>
                  )}

                </tr>
              ))}

            </tbody>
          )}

        </table>

        {isLoading && (
          <div className="w-full flex justify-center py-12">
            <div className="animate-spin h-6 w-6 border-4 border-slate-200 border-t-sky-500 rounded-full" />
          </div>
        )}

      </div>

      {/* PAGINATION BELOW THE TABLE */}
      {count > 0 && (
        <TablePagination
          count={count}
          currentCount={data.length}
          fetchList={fetchList}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={onPageChange}
          itemLabel={itemLabel}
        />
      )}
    </div>
  );
}
