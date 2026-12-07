import { Component, computed, input, output, signal } from '@angular/core';
import { UiProgressComponent } from './ui-progress.component';

export interface UiUploadFileState {
  file: File;
  progress: number | null;
  error?: string;
}

export interface UiFileRejection {
  file: File;
  reason: 'type' | 'size' | 'count';
}

let nextUploadId = 0;

@Component({
  selector: 'ui-file-upload',
  standalone: true,
  imports: [UiProgressComponent],
  template: `
    <div class="w-full space-y-2">
      @if (label()) {
        <label [for]="resolvedId()" class="block text-[13px] font-semibold text-ink">
          {{ label() }}
        </label>
      }

      <div
        class="rounded-hpanel border-2 border-dashed p-6 text-center transition-colors"
        [class.border-brand]="dragging()"
        [class.bg-brand-soft]="dragging()"
        [class.border-edge-strong]="!dragging()"
        [class.bg-canvas]="!dragging()"
        [class.opacity-50]="disabled()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
      >
        <input
          [id]="resolvedId()"
          type="file"
          class="sr-only"
          [attr.accept]="accept() || null"
          [multiple]="multiple()"
          [disabled]="disabled()"
          (change)="onFileInput($event)"
        />
        <label
          [for]="resolvedId()"
          class="cursor-pointer text-[13px] font-semibold text-brand hover:text-brand-hover"
        >
          Click to upload
        </label>
        <span class="text-[13px] text-ink-secondary"> or drag and drop</span>
        @if (hint()) {
          <p class="mt-1 text-xs text-ink-muted">{{ hint() }}</p>
        }
      </div>

      @for (err of errors(); track err) {
        <p class="text-xs text-status-danger">{{ err }}</p>
      }

      @if (files().length > 0) {
        <ul class="space-y-2">
          @for (item of files(); track item.file.name) {
            <li class="rounded-control border border-edge bg-surface p-3 space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-medium text-ink truncate">{{ item.file.name }}</span>
                <button
                  type="button"
                  aria-label="Remove file"
                  class="text-ink-muted hover:text-status-danger"
                  (click)="fileRemoved.emit(item.file)"
                >
                  ✕
                </button>
              </div>
              @if (item.error) {
                <p class="text-xs text-status-danger">{{ item.error }}</p>
              } @else if (item.progress !== null) {
                <ui-progress [value]="item.progress" size="sm" [showValue]="true" />
              }
            </li>
          }
        </ul>
      }
    </div>
  `
})
export class UiFileUploadComponent {
  private readonly fallbackId = `ui-file-upload-${++nextUploadId}`;

  readonly id = input<string | undefined>(undefined);
  readonly label = input<string | undefined>(undefined);
  readonly accept = input<string | undefined>(undefined);
  readonly multiple = input(false);
  readonly maxSizeMb = input<number | undefined>(undefined);
  readonly maxFiles = input<number | undefined>(undefined);
  readonly hint = input<string | undefined>(undefined);
  readonly errors = input<readonly string[]>([]);
  readonly files = input<readonly UiUploadFileState[]>([]);
  readonly disabled = input(false);

  readonly filesSelected = output<readonly File[]>();
  readonly fileRemoved = output<File>();
  readonly rejected = output<readonly UiFileRejection[]>();

  readonly dragging = signal(false);
  readonly resolvedId = computed(() => this.id() || this.fallbackId);

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled()) {
      this.dragging.set(true);
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (this.disabled()) return;
    const dropped = Array.from(event.dataTransfer?.files ?? []);
    this.processFiles(dropped);
  }

  onFileInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const picked = Array.from(inputEl.files ?? []);
    this.processFiles(picked);
    inputEl.value = '';
  }

  private processFiles(incoming: File[]): void {
    if (incoming.length === 0) return;

    const accepted: File[] = [];
    const rejected: UiFileRejection[] = [];
    const maxBytes = this.maxSizeMb() ? this.maxSizeMb()! * 1024 * 1024 : null;
    const maxFiles = this.maxFiles();
    const existingCount = this.files().length;

    for (const file of incoming) {
      if (maxFiles !== undefined && existingCount + accepted.length >= maxFiles) {
        rejected.push({ file, reason: 'count' });
        continue;
      }
      if (!this.matchesAccept(file)) {
        rejected.push({ file, reason: 'type' });
        continue;
      }
      if (maxBytes !== null && file.size > maxBytes) {
        rejected.push({ file, reason: 'size' });
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length > 0) {
      this.filesSelected.emit(accepted);
    }
    if (rejected.length > 0) {
      this.rejected.emit(rejected);
    }
  }

  private matchesAccept(file: File): boolean {
    const accept = this.accept();
    if (!accept) return true;
    const tokens = accept.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    const name = file.name.toLowerCase();
    const mime = file.type.toLowerCase();
    return tokens.some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (token.endsWith('/*')) return mime.startsWith(token.slice(0, -1));
      return mime === token;
    });
  }
}
