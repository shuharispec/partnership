import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CapTableApiService } from '../../core/services/cap-table-api.service';
import { parseApiError } from '../../core/utils/api-error.util';
import {
  MockStateService,
  PROTOTYPE_VIEW_STATES,
  PrototypeViewState
} from '../../shared/services/mock-state.service';
import {
  UiAlertComponent,
  UiBadgeComponent,
  UiBreadcrumbComponent,
  UiCardComponent,
  UiCellDirective,
  UiColumnDirective,
  UiDonutChartComponent,
  UiDonutSegment,
  UiInputComponent,
  UiSelectComponent,
  UiStatCardComponent,
  UiTableComponent,
  UiTableSort
} from '../../shared/ui';
import { CAP_TABLE_MOCK_DATA, CapTableEntry, CapTableSummary } from './cap-table.mock';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    UiAlertComponent,
    UiBadgeComponent,
    UiBreadcrumbComponent,
    UiCardComponent,
    UiCellDirective,
    UiColumnDirective,
    UiDonutChartComponent,
    UiInputComponent,
    UiSelectComponent,
    UiStatCardComponent,
    UiTableComponent
  ],
  template: `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <ui-breadcrumb [items]="[{ label: 'Partnership', link: '/dashboard' }, { label: 'Dashboard / Cap Table' }]" />
          <h1 class="mt-1 text-2xl font-bold tracking-tight text-ink">Dashboard / Cap Table</h1>
          <p class="text-sm text-ink-muted mt-1">
            Visão consolidada da composição societária, saldo em tesouraria e distribuição de cotas.
          </p>
        </div>

        <div class="w-44">
          <ui-select
            ariaLabel="Prototype view state"
            [options]="stateOptions"
            [ngModel]="mockState.state()"
            (ngModelChange)="onStateChange($event)"
            tooltip="Simula os estados da tela (filled, empty, loading, error)"
          />
        </div>
      </header>

      @if (errorMessage() || mockState.state() === 'error') {
        <ui-alert
          tone="error"
          title="Erro ao carregar Cap Table"
          [message]="errorMessage() ?? 'Não foi possível carregar os dados societários. Tente novamente.'"
          code="CAP_TABLE_500"
          actionLabel="Tentar novamente"
          (actionClicked)="loadSummary()"
        />
      }

      <section aria-label="KPIs Societários" class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ui-stat-card
          label="Total Autorizado"
          [value]="kpiTotalAuthorized()"
          [loading]="isLoading()"
          tooltip="Total de cotas emitidas pela sociedade"
        />
        <ui-stat-card
          label="Em Tesouraria"
          [value]="kpiInTreasury()"
          tone="brand"
          [loading]="isLoading()"
          tooltip="Cotas disponíveis para novas campanhas de adesão"
        />
        <ui-stat-card
          label="Distribuídas"
          [value]="kpiDistributed()"
          tone="active"
          [loading]="isLoading()"
          tooltip="Cotas alocadas aos sócios ativos e eletivos"
        />
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-5">
          <ui-card title="Distribuição Societária" subtitle="Tesouraria vs. Sócios" accent="primary">
            <ui-donut-chart
              [segments]="donutSegments()"
              centerLabel="Cotas"
              [centerValue]="kpiTotalAuthorized()"
              [loading]="isLoading()"
              emptyMessage="Nenhuma cota distribuída até o momento."
              ariaLabel="Distribuição societária entre tesouraria e sócios"
            />
          </ui-card>
        </div>

        <div class="lg:col-span-7">
          <ui-card title="Cap Table — Sócios" subtitle="Participação individual por sócio" padding="none">
            <div class="p-4 border-b border-edge flex items-center justify-between gap-3 bg-canvas/50">
              <div class="w-full sm:w-72">
                <ui-input
                  type="search"
                  placeholder="Buscar sócio..."
                  ariaLabel="Buscar sócio"
                  [ngModel]="searchTerm()"
                  (ngModelChange)="searchTerm.set($event)"
                />
              </div>
              <span class="text-xs text-ink-muted tabular-nums shrink-0">
                {{ filteredEntries().length }} sócio(s)
              </span>
            </div>

            <ui-table
              [data]="filteredEntries()"
              trackBy="partnerId"
              [loading]="isLoading()"
              [sort]="sort()"
              (sortChange)="sort.set($event)"
              emptyTitle="Nenhum sócio encontrado"
              emptyDescription="Nenhuma cota foi distribuída ou o filtro não retornou resultados."
            >
              <ui-column key="partnerName" header="Sócio" [sortable]="true">
                <ng-template uiCell let-row>
                  <span class="font-medium text-ink">{{ row.partnerName }}</span>
                </ng-template>
              </ui-column>

              <ui-column key="partnerType" header="Tipo">
                <ng-template uiCell let-row>
                  <ui-badge [tone]="row.partnerType === 'Ativo' ? 'brand' : 'silver'">
                    {{ row.partnerType }}
                  </ui-badge>
                </ng-template>
              </ui-column>

              <ui-column key="quotas" header="Cotas" [sortable]="true" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums">{{ row.quotas.toLocaleString('pt-BR') }}</span>
                </ng-template>
              </ui-column>

              <ui-column key="percentage" header="% Part." [sortable]="true" [numeric]="true" align="end">
                <ng-template uiCell let-row>
                  <span class="font-mono tabular-nums">{{ row.percentage.toFixed(2) }}%</span>
                </ng-template>
              </ui-column>

              <ui-column key="status" header="Status">
                <ng-template uiCell let-row>
                  <ui-badge [tone]="row.status === 'Active' ? 'active' : 'pending'">
                    {{ row.status }}
                  </ui-badge>
                </ng-template>
              </ui-column>
            </ui-table>
          </ui-card>
        </div>
      </div>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly capTableApi = inject(CapTableApiService);
  readonly mockState = inject(MockStateService);

  readonly stateOptions = PROTOTYPE_VIEW_STATES.map((s) => ({
    label: `State: ${s}`,
    value: s
  }));

  readonly searchTerm = signal('');
  readonly sort = signal<UiTableSort>({ active: 'quotas', direction: 'desc' });
  readonly apiLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly apiSummary = signal<CapTableSummary | null>(null);

  readonly isLoading = computed(() => this.apiLoading() || this.mockState.state() === 'loading');

  readonly summary = computed(() => {
    if (this.mockState.state() === 'empty' || this.mockState.state() === 'error') {
      return {
        totalAuthorized: 100000,
        inTreasury: 100000,
        distributed: 0,
        entries: [] as CapTableEntry[]
      };
    }
    return this.apiSummary() ?? CAP_TABLE_MOCK_DATA;
  });

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.mockState.setState('filled');
    this.apiLoading.set(true);
    this.errorMessage.set(null);

    this.capTableApi.getSummary().subscribe({
      next: (data) => {
        this.apiSummary.set(data);
        this.apiLoading.set(false);
      },
      error: (err) => {
        const parsed = parseApiError(err);
        this.errorMessage.set(parsed.message || 'Falha ao carregar dados do Cap Table.');
        this.apiLoading.set(false);
      }
    });
  }

  readonly kpiTotalAuthorized = computed(() =>
    this.summary().totalAuthorized.toLocaleString('pt-BR')
  );
  readonly kpiInTreasury = computed(() =>
    this.summary().inTreasury.toLocaleString('pt-BR')
  );
  readonly kpiDistributed = computed(() =>
    this.summary().distributed.toLocaleString('pt-BR')
  );

  readonly donutSegments = computed<readonly UiDonutSegment[]>(() => {
    const data = this.summary();
    if (data.entries.length === 0) return [];

    const ativos = data.entries
      .filter((e) => e.partnerType === 'Ativo')
      .reduce((acc, e) => acc + e.quotas, 0);
    const eletivos = data.entries
      .filter((e) => e.partnerType === 'Eletivo')
      .reduce((acc, e) => acc + e.quotas, 0);

    return [
      { label: 'Tesouraria', value: data.inTreasury, color: '#213946' },
      { label: 'Sócios Ativos', value: ativos, color: '#2F7D12' },
      { label: 'Sócios Eletivos', value: eletivos, color: '#FFBB00' }
    ];
  });

  readonly filteredEntries = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const currentSort = this.sort();
    let rows = this.summary().entries;

    if (term) {
      rows = rows.filter((r) => r.partnerName.toLowerCase().includes(term));
    }

    return [...rows].sort((a, b) => {
      const dir = currentSort.direction === 'asc' ? 1 : -1;
      if (currentSort.active === 'partnerName') {
        return a.partnerName.localeCompare(b.partnerName) * dir;
      }
      if (currentSort.active === 'percentage') {
        return (a.percentage - b.percentage) * dir;
      }
      return (a.quotas - b.quotas) * dir;
    });
  });

  onStateChange(next: string): void {
    this.mockState.setState(next as PrototypeViewState);
  }
}
