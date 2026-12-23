export interface ExcelPreview {
  reportId: string;
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: string[][];
  totalRows: number;
  displayedRows: number;
  truncated: boolean;
  page: number;
  pageSize: number;
}
