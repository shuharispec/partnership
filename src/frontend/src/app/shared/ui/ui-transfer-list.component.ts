import { CdkListbox, CdkOption } from '@angular/cdk/listbox';
import { Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { UiButtonComponent } from './ui-button.component';
import { UiInputComponent } from './ui-input.component';

export interface UiTransferOption<T = string> {
  label: string;
  value: T;
  group?: string;
}

@Component({
  selector: 'ui-transfer-list',
  standalone: true,
  imports: [FormsModule, CdkListbox, CdkOption, UiButtonComponent, UiInputComponent],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiTransferListComponent),
      multi: true
    }
  ],
  template: `
    <div class="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-stretch">
      <section class="rounded-hpanel border border-edge bg-surface flex flex-col overflow-hidden">
        <header class="px-3.5 py-2.5 border-b border-edge bg-canvas-subtle flex items-center justify-between">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {{ availableLabel() }}
          </span>
          <span class="text-xs font-semibold tabular-nums text-ink-secondary">
            {{ availableItems().length }}
          </span>
        </header>

        @if (searchable()) {
          <div class="p-2 border-b border-edge">
            <ui-input
              type="search"
              ariaLabel="Search available options"
              placeholder="Filter available…"
              [ngModel]="availableQuery()"
              (ngModelChange)="availableQuery.set($event)"
            />
          </div>
        }

        @if (loading()) {
          <div class="p-4 text-xs text-ink-muted">Loading…</div>
        } @else {
          <ul
            cdkListbox
            [cdkListboxMultiple]="true"
            [cdkListboxValue]="selectedAvailable()"
            (cdkListboxValueChange)="onAvailableSelect($event.value)"
            class="flex-1 max-h-56 overflow-auto p-1.5 space-y-1 focus:outline-none"
          >
            @for (opt of availableItems(); track opt.value) {
              <li
                [cdkOption]="opt.value"
                class="cursor-pointer rounded-control px-2.5 py-1.5 text-[13px] text-ink transition-colors hover:bg-canvas-subtle aria-selected:bg-brand-soft aria-selected:text-brand aria-selected:font-medium"
              >
                {{ opt.label }}
              </li>
            }
          </ul>
        }
      </section>

      <div class="flex md:flex-col items-center justify-center gap-2 py-1">
        <ui-button
          variant="secondary"
          size="sm"
          ariaLabel="Move selected to assigned"
          [disabled]="effectiveDisabled() || selectedAvailable().length === 0"
          (clicked)="moveSelectedToAssigned()"
        >
          ›
        </ui-button>
        <ui-button
          variant="secondary"
          size="sm"
          ariaLabel="Move all to assigned"
          [disabled]="effectiveDisabled() || availableItems().length === 0"
          (clicked)="moveAllToAssigned()"
        >
          »
        </ui-button>
        <ui-button
          variant="secondary"
          size="sm"
          ariaLabel="Move selected to available"
          [disabled]="effectiveDisabled() || selectedAssigned().length === 0"
          (clicked)="moveSelectedToAvailable()"
        >
          ‹
        </ui-button>
        <ui-button
          variant="secondary"
          size="sm"
          ariaLabel="Move all to available"
          [disabled]="effectiveDisabled() || assignedItems().length === 0"
          (clicked)="moveAllToAvailable()"
        >
          «
        </ui-button>
      </div>

      <section class="rounded-hpanel border border-edge bg-surface flex flex-col overflow-hidden">
        <header class="px-3.5 py-2.5 border-b border-edge bg-canvas-subtle flex items-center justify-between">
          <span class="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {{ assignedLabel() }}
          </span>
          <span class="text-xs font-semibold tabular-nums text-ink-secondary">
            {{ assignedItems().length }}
          </span>
        </header>

        @if (searchable()) {
          <div class="p-2 border-b border-edge">
            <ui-input
              type="search"
              ariaLabel="Search assigned options"
              placeholder="Filter assigned…"
              [ngModel]="assignedQuery()"
              (ngModelChange)="assignedQuery.set($event)"
            />
          </div>
        }

        <ul
          cdkListbox
          [cdkListboxMultiple]="true"
          [cdkListboxValue]="selectedAssigned()"
          (cdkListboxValueChange)="onAssignedSelect($event.value)"
          class="flex-1 max-h-56 overflow-auto p-1.5 space-y-1 focus:outline-none"
        >
          @for (opt of assignedItems(); track opt.value) {
            <li
              [cdkOption]="opt.value"
              class="cursor-pointer rounded-lg px-2.5 py-1.5 text-sm text-ink transition-colors hover:bg-canvas-subtle aria-selected:bg-brand-soft aria-selected:text-brand aria-selected:font-medium"
            >
              {{ opt.label }}
            </li>
          }
        </ul>
      </section>
    </div>
  `
})
export class UiTransferListComponent<T = string> implements ControlValueAccessor {
  readonly options = input.required<readonly UiTransferOption<T>[]>();
  readonly availableLabel = input('Available');
  readonly assignedLabel = input('Assigned');
  readonly searchable = input(true);
  readonly loading = input(false);
  readonly disabled = input(false);

  readonly assignedValues = signal<readonly T[]>([]);
  readonly selectedAvailable = signal<readonly T[]>([]);
  readonly selectedAssigned = signal<readonly T[]>([]);
  readonly availableQuery = signal('');
  readonly assignedQuery = signal('');
  private readonly cvaDisabled = signal(false);

  readonly effectiveDisabled = computed(() => this.disabled() || this.cvaDisabled());

  readonly availableItems = computed(() => {
    const assigned = new Set(this.assignedValues());
    const q = this.availableQuery().trim().toLowerCase();
    return this.options().filter(
      (o) => !assigned.has(o.value) && (!q || o.label.toLowerCase().includes(q))
    );
  });

  readonly assignedItems = computed(() => {
    const assigned = new Set(this.assignedValues());
    const q = this.assignedQuery().trim().toLowerCase();
    return this.options().filter(
      (o) => assigned.has(o.value) && (!q || o.label.toLowerCase().includes(q))
    );
  });

  private onChange: (value: readonly T[]) => void = () => {};
  private onTouched: () => void = () => {};

  onAvailableSelect(values: readonly T[]): void {
    this.selectedAvailable.set(values);
  }

  onAssignedSelect(values: readonly T[]): void {
    this.selectedAssigned.set(values);
  }

  moveSelectedToAssigned(): void {
    const next = [...this.assignedValues(), ...this.selectedAvailable()];
    this.selectedAvailable.set([]);
    this.updateAssigned(next);
  }

  moveAllToAssigned(): void {
    const toAdd = this.availableItems().map((o) => o.value);
    this.selectedAvailable.set([]);
    this.updateAssigned([...this.assignedValues(), ...toAdd]);
  }

  moveSelectedToAvailable(): void {
    const toRemove = new Set(this.selectedAssigned());
    this.selectedAssigned.set([]);
    this.updateAssigned(this.assignedValues().filter((v) => !toRemove.has(v)));
  }

  moveAllToAvailable(): void {
    const toRemove = new Set(this.assignedItems().map((o) => o.value));
    this.selectedAssigned.set([]);
    this.updateAssigned(this.assignedValues().filter((v) => !toRemove.has(v)));
  }

  writeValue(value: readonly T[] | null | undefined): void {
    this.assignedValues.set(Array.isArray(value) ? [...value] : []);
  }

  registerOnChange(fn: (value: readonly T[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
  }

  private updateAssigned(next: readonly T[]): void {
    this.assignedValues.set(next);
    this.onChange(next);
    this.onTouched();
  }
}
