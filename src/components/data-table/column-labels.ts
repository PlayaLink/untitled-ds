/** Optional translations for column layout controls. English is the default. */
export interface DataTableColumnLabels {
  manageColumns?: string
  visibilityAndOrder?: string
  dragColumn?: string
  reorderColumn?: (label: string) => string
  resizeColumn?: (label: string) => string
  columnMenu?: (label: string) => string
  activeFilters?: (count: number) => string
  filter?: string
  clearFilter?: string
  /** @deprecated Visibility is managed exclusively by the column manager. */
  hideColumn?: string
}
