/** Upper bound for user-selected local evidence and case bundle files. */
export const maxLocalImportBytes = 32_000_000;
/** Bound parsed historian complexity while still allowing 16 aligned 30k-sample loops. */
export const maxLocalImportRows = 500_000;
export const maxLocalImportColumns = 128;
export const maxLocalImportCells = 2_000_000;
