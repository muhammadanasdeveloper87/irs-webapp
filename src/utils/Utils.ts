import dayjs from "dayjs";

export const validPhone = /[^0-9+()-]|([+-])\1+/g;
export const onlyPhone = (str: any = ""): string => String(str ?? "").replace(validPhone, "");

export const filterName = (list: any[], id: any): string =>
  list?.find((val) => val?.id === parseInt(id, 10))?.name || "";

export const setDataObject = (obj: Record<string, any>): Record<string, any> => {
  Object.keys(obj).forEach((key) => {
    if (key.includes("date") || key.includes("From") || key.includes("To")) {
      obj[key] = obj[key] ? dayjs(obj[key]).format("YYYY-MM-DD") : "";
    } else if (obj[key] === "" || obj[key] == null) {
      obj[key] = "";
    }
  });
  return obj;
};

export const downloadExcel = async (jsonData: any[], name?: string) => {
  if (typeof window === "undefined") return;

  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");

  if (Array.isArray(jsonData) && jsonData.length) {
    ws.columns = Object.keys(jsonData[0]).map((key) => ({
      header: key,
      key,
    }));
    ws.addRows(jsonData);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${String(name || "export").replace(/\s+/g, "")}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
};

export const alphaRegex = /^[A-Za-z ]*$/;
export const numberRegex = /^\d*$/;
export const idRegex = /^[\d-]*$/;
export const decimalRegex = /^[\d.]*$/;
export const phoneRegex = /^[\d+]*$/;
export const alphanumericRegex = /^[a-zA-Z0-9 ]*$/;
export const alphaSpecialCharRegex = /^[a-zA-Z!@#$%^&*(),.?":{}|<>]+$/;
