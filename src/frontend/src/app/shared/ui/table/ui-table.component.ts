import { CdkTableModule } from '@angular/cdk/table';
import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  TemplateRef,
  computed,
  contentChild,
  contentChildren,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiAlertComponent } from '../ui-alert.component';
import { TranslocoPipe } from '@jsverse/transloco';
import { UiButtonComponent } from '../ui-button.component';
import { UiCheckboxComponent } from '../ui-checkbox.component';
import { UiEmptyStateComponent } from '../ui-empty-state.component';
import { UiTooltipDirective } from '../ui-tooltip.directive';
import { buildCsvContent } from './ui-table-csv.util';

export interface UiTableSort {
  active: string;
  direction: 'asc' | 'desc';
}

export interface UiTablePageEvent {
  page: number;
  pageSize: number;
}

export type UiTableSelectable = 'none' | 'single' | 'multi';
export type UiColumnAlign = 'start' | 'end' | 'center';

@Directive({
  selector: '[uiCell]',
  standalone: true
})
export class UiCellDirective {
  readonly templateRef = inject(TemplateRef<unknown>);
}

@Directive({
  selector: 'ui-column',
  standalone: true
})
export class UiColumnDirective {
  readonly key = input.required<string>();
  readonly header = input.required<string>();
  readonly sortable = input(false);
  readonly align = input<UiColumnAlign>('start');
  readonly numeric = input(false);
  readonly width = input<string | undefined>(undefined);
  readonly headerTooltip = input<string | undefined>(undefined);

  readonly cellTemplate = contentChild(UiCellDirective);
}

@Component({
  selector: 'ui-table',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslocoPipe,
    CdkTableModule,
    UiAlertComponent,
    UiButtonComponent,
    UiCheckboxComponent,
    UiEmptyStateComponent,
    UiTooltipDirective
  ],
  template: `
    <div class="w-full">
      @if (exportFileName() && !loading() && data().length > 0) {
        <div class="px-4 py-2.5 border-b border-edge flex items-center justify-end bg-canvas/30">
          <ui-button variant="secondary" size="sm" (clicked)="onExport()">
            Export CSV
          </ui-button>
        </div>
      }

      @if (error()) {
        <div class="p-4">
          <ui-alert
            tone="error"
            [message]="error()!"
            actionLabel="Retry"
            (actionClicked)="retryClicked.emit()"
          />
        </div>
      } @else if (loading()) {
        <div class="p-6 space-y-3" aria-busy="true" aria-label="Loading table data">
          @for (row of skeletonRows; track row) {
            <div class="h-10 w-full animate-pulse rounded-lg bg-canvas-subtle"></div>
          }
        </div>
      } @else if (data().length === 0) {
        <ui-empty-state [title]="emptyTitle()" [description]="emptyDescription()" />
      } @else {
        <div class="overflow-x-auto">
          <table
            cdk-table
            [dataSource]="data()"
            [trackBy]="cdkTrackBy"
            class="min-w-full divide-y divide-edge text-left text-[13px]"
            [class.table-fixed]="fixedLayout()"
            [class.w-full]="fixedLayout()"
            [style.minWidth]="fixedLayout() ? (minTableWidth() || '960px') : null"
          >
            @if (selectable() !== 'none') {
              <ng-container cdkColumnDef="__select">
                <th
                  cdk-header-cell
                  *cdkHeaderCellDef
                  class="w-10 px-4 py-2.5 bg-canvas-subtle text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  [class.sticky]="stickyHeader()"
                  [class.top-0]="stickyHeader()"
                  [class.z-10]="stickyHeader()"
                >
                  @if (selectable() === 'multi') {
                    <ui-checkbox
                      ariaLabel="Select all rows"
                      [ngModel]="allSelected()"
                      [indeterminate]="someSelected()"
                      (ngModelChange)="toggleAll($event)"
                    />
                  }
                </th>
                <td cdk-cell *cdkCellDef="let row" class="w-10 px-4 py-2.5" (click)="$event.stopPropagation()">
                  <ui-checkbox
                    ariaLabel="Select row"
                    [ngModel]="isRowSelected(row)"
                    (ngModelChange)="toggleRow(row)"
                  />
                </td>
              </ng-container>
            }

            @for (col of columns(); track col.key()) {
              <ng-container [cdkColumnDef]="col.key()">
                <th
                  cdk-header-cell
                  *cdkHeaderCellDef
                  [style.width]="col.width() || null"
                  [class]="headerClasses(col)"
                  uiTooltip
                  [tooltip]="col.headerTooltip() ?? null"
                >
                  @if (col.sortable()) {
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 font-semibold uppercase tracking-wider hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded"
                      (click)="onSort(col.key())"
                    >
                      <span>{{ col.header() }}</span>
                      <span aria-hidden="true" class="text-[10px]">
                        {{ sortIcon(col.key()) }}
                      </span>
                    </button>
                  } @else {
                    <span>{{ col.header() }}</span>
                  }
                </th>
                <td cdk-cell *cdkCellDef="let row" [class]="cellClasses(col)">
                  @if (col.cellTemplate(); as tpl) {
                    <ng-container
                      [ngTemplateOutlet]="tpl.templateRef"
                      [ngTemplateOutletContext]="{ $implicit: row }"
                    />
                  } @else {
                    {{ readCellValue(row, col.key()) }}
                  }
                </td>
              </ng-container>
            }

            <tr cdk-header-row *cdkHeaderRowDef="displayedColumns(); sticky: stickyHeader()"></tr>
            <tr
              cdk-row
              *cdkRowDef="let row; columns: displayedColumns()"
              class="bg-surface even:bg-canvas-subtle/60 hover:bg-brand-soft/60 transition-colors"
              (click)="rowClick.emit(row)"
            ></tr>
          </table>
        </div>

        <footer
          class="px-4 py-2.5 border-t border-edge bg-canvas-subtle rounded-b-hpanel flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-secondary"
        >
          <span class="tabular-nums">
            {{ 'common.paginationSummary' | transloco: { page: page(), totalPages: totalPages(), total: totalCount() } }}
          </span>
          <div class="flex items-center gap-2">
            <ui-button
              variant="secondary"
              size="sm"
              [disabled]="page() <= 1"
              (clicked)="goToPage(page() - 1)"
            >
              {{ 'common.previous' | transloco }}
            </ui-button>
            <ui-button
              variant="secondary"
              size="sm"
              [disabled]="page() >= totalPages()"
              (clicked)="goToPage(page() + 1)"
            >
              {{ 'common.next' | transloco }}
            </ui-button>
          </div>
        </footer>
      }
    </div>
  `
})
export class UiTableComponent<T extends object> {
  readonly columns = contentChildren(UiColumnDirective);

  readonly data = input.required<readonly T[]>();
  readonly trackBy = input.required<keyof T>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly emptyTitle = input('No records found');
  readonly emptyDescription = input('Try adjusting your filters.');
  readonly selectable = input<UiTableSelectable>('none');
  readonly sort = input<UiTableSort | null>(null);
  readonly page = input(1);
  readonly pageSize = input(10);
  readonly totalCount = input(0);
  readonly pageSizeOptions = input<readonly number[]>([10, 25, 50]);
  readonly exportFileName = input<string | undefined>(undefined);
  readonly stickyHeader = input(false);
  readonly fixedLayout = input(false);
  readonly minTableWidth = input<string | undefined>(undefined);

  readonly sortChange = output<UiTableSort>();
  readonly pageChange = output<UiTablePageEvent>();
  readonly selectionChange = output<readonly T[]>();
  readonly rowClick = output<T>();
  readonly exportRequested = output<void>();
  readonly retryClicked = output<void>();

  readonly skeletonRows = [1, 2, 3, 4];
  private readonly selectedKeys = signal<Set<unknown>>(new Set());

  readonly displayedColumns = computed(() => {
    const cols = this.columns().map((c) => c.key());
    return this.selectable() === 'none' ? cols : ['__select', ...cols];
  });

  readonly totalPages = computed(() => {
    const size = Math.max(1, this.pageSize());
    return Math.max(1, Math.ceil(this.totalCount() / size));
  });

  readonly allSelected = computed(() => {
    const rows = this.data();
    return rows.length > 0 && rows.every((r) => this.isRowSelected(r));
  });

  readonly someSelected = computed(() => {
    const rows = this.data();
    const count = rows.filter((r) => this.isRowSelected(r)).length;
    return count > 0 && count < rows.length;
  });

  readonly cdkTrackBy = (_index: number, item: T): unknown => item[this.trackBy()];

  readCellValue(row: T, key: string): unknown {
    return (row as Record<string, unknown>)[key] ?? '';
  }

  headerClasses(col: UiColumnDirective): string {
    const align = this.alignClass(col.numeric() ? 'end' : col.align());
    const sticky = this.stickyHeader() ? 'sticky top-0 z-10' : '';
    return `px-4 py-2.5 bg-canvas-subtle text-xs font-semibold uppercase tracking-wider text-ink-muted ${align} ${sticky}`.trim();
  }

  cellClasses(col: UiColumnDirective): string {
    const align = this.alignClass(col.numeric() ? 'end' : col.align());
    const numeric = col.numeric() ? 'tabular-nums font-mono text-xs' : '';
    return `px-4 py-2.5 ${align} ${numeric}`.trim();
  }

  sortIcon(key: string): string {
    const current = this.sort();
    if (!current || current.active !== key) return '⇅';
    return current.direction === 'asc' ? '↑' : '↓';
  }

  onSort(key: string): void {
    const current = this.sort();
    const direction: 'asc' | 'desc' =
      current?.active === key && current.direction === 'asc' ? 'desc' : 'asc';
    this.sortChange.emit({ active: key, direction });
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.pageChange.emit({ page: nextPage, pageSize: this.pageSize() });
  }

  isRowSelected(row: T): boolean {
    return this.selectedKeys().has(row[this.trackBy()]);
  }

  toggleRow(row: T): void {
    const key = row[this.trackBy()];
    const next = new Set(this.selectable() === 'single' ? [] : this.selectedKeys());
    if (this.selectedKeys().has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.selectedKeys.set(next);
    this.emitSelection(next);
  }

  toggleAll(checked: boolean): void {
    const next = new Set<unknown>();
    if (checked) {
      for (const row of this.data()) {
        next.add(row[this.trackBy()]);
      }
    }
    this.selectedKeys.set(next);
    this.emitSelection(next);
  }

  onExport(): void {
    this.exportRequested.emit();
    const fileName = this.exportFileName();
    if (!fileName || typeof document === 'undefined') return;
    const cols = this.columns().map((c) => ({ key: c.key(), header: c.header() }));
    const csv = buildCsvContent(this.data(), cols);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private emitSelection(keys: Set<unknown>): void {
    const keyProp = this.trackBy();
    this.selectionChange.emit(this.data().filter((r) => keys.has(r[keyProp])));
  }

  private alignClass(align: UiColumnAlign): string {
    if (align === 'end') return 'text-right';
    if (align === 'center') return 'text-center';
    return 'text-left';
  }
}
