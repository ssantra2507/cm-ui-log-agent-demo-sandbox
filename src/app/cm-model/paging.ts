/** Paging is an interface used for describing the pagination of data tables */
export interface Paging {
  /** Total Cases is the total number of items in the table */
  TotalCases: number;
  /** TotalBatches is the number of batches */
  TotalBatches: number;
  /** BatchNumber is the current batch number selected */
  BatchNumber: number;
  /** WorkId is the work identifier */
  WorkID: number;
  /** selected batch is the currently selected batch */
  SelectedBatch: number;
}
