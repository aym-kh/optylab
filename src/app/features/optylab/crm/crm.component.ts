import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../../core/auth/auth.store';
import { OrdersService } from '../../../core/services/orders.service';
import type { OrderDetails, OrderEvent, OrderStatus, OrderSummary } from '../../../shared/types';
import {
  availableOrderTransitions,
  frameTypeLabel,
  formatOrderDate,
  formatOrderEventDate,
  formatTnd,
  orderErrorMessage,
  orderStatusLabel,
} from '../../../util/helpers';

type CrmDetailTab = 'details' | 'history' | 'lab-ticket' | 'erp';

interface CrmColumn {
  status: OrderStatus;
  orders: OrderSummary[];
}

@Component({
  selector: 'app-optylab-crm',
  imports: [RouterLink],
  templateUrl: './crm.component.html',
})
export class CrmComponent implements OnInit {
  private readonly ordersService = inject(OrdersService);
  private readonly authStore = inject(AuthStore);

  protected readonly statuses: OrderStatus[] = [
    'draft',
    'submitted',
    'changes_requested',
    'approved',
    'in_production',
    'dispatched',
  ];
  protected readonly statusLabel = orderStatusLabel;
  protected readonly formatDate = formatOrderDate;
  protected readonly formatEventDate = formatOrderEventDate;
  protected readonly formatMoney = formatTnd;
  protected readonly frameLabel = frameTypeLabel;

  readonly orders = signal<OrderSummary[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly statusFilter = signal<OrderStatus | 'all'>('all');
  readonly agentFilter = signal('all');
  readonly isTeamLead = computed(() => this.authStore.user()?.role === 'team_lead');
  readonly selectedOrderId = signal<string | null>(null);
  readonly selectedOrder = signal<OrderDetails | null>(null);
  readonly selectedOrderSummary = computed(() => {
    const id = this.selectedOrderId();
    return id ? this.orders().find((order) => order.id === id) ?? null : null;
  });
  readonly orderEvents = signal<OrderEvent[]>([]);
  readonly isDrawerLoading = signal(false);
  readonly drawerErrorMessage = signal<string | null>(null);
  readonly historyErrorMessage = signal<string | null>(null);
  readonly isTransitioning = signal(false);
  readonly transitionErrorMessage = signal<string | null>(null);
  readonly drawerTab = signal<CrmDetailTab>('details');
  readonly reviewNote = signal('');
  readonly erpPayload = computed(() => {
    const order = this.selectedOrder();
    if (!order) {
      return '';
    }

    return JSON.stringify({
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
      optician: { id: order.opticianId, name: order.opticianName },
      lens: { id: order.lensId, name: order.lensName },
      frameType: order.frameType,
      prescription: order.prescription,
      coatings: order.coatings,
      pricing: {
        currency: 'TND',
        subtotal: order.subtotalTnd,
        discountPercent: order.discountPct,
        total: order.totalTnd,
      },
      labNotes: order.labNotes,
    }, null, 2);
  });

  readonly agentOptions = computed(() => {
    const agents = new Map<string, string>();
    for (const order of this.orders()) {
      if (order.createdByName) {
        agents.set(order.createdBy, order.createdByName);
      }
    }

    return [...agents.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((left, right) => left.name.localeCompare(right.name));
  });

  readonly filteredOrders = computed(() => {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    const status = this.statusFilter();
    const agentId = this.agentFilter();

    return this.orders().filter((order) => {
      if (status !== 'all' && order.status !== status) {
        return false;
      }
      if (agentId !== 'all' && order.createdBy !== agentId) {
        return false;
      }
      if (!query) {
        return true;
      }

      return [
        order.orderNumber,
        order.opticianName,
        order.lensName,
        order.createdByName ?? '',
        this.statusLabel(order.status),
      ].some((value) => value.toLocaleLowerCase().includes(query));
    });
  });

  readonly boardColumns = computed<CrmColumn[]>(() => this.statuses.map((status) => ({
    status,
    orders: this.filteredOrders().filter((order) => order.status === status),
  })));

  readonly metrics = computed(() => {
    const activeOrders = this.orders().filter((order) => order.status !== 'dispatched');
    return {
      activeOrders: activeOrders.length,
      pendingReview: activeOrders.filter((order) => order.status === 'submitted').length,
      inProduction: activeOrders.filter((order) => order.status === 'in_production').length,
      pipelineValue: activeOrders.reduce((total, order) => total + order.totalTnd, 0),
    };
  });

  ngOnInit(): void {
    void this.loadOrders();
  }

  protected async loadOrders(showLoading = true): Promise<void> {
    if (showLoading) {
      this.isLoading.set(true);
    }
    this.errorMessage.set(null);

    try {
      this.orders.set(await this.ordersService.loadOrders());
    } catch (error: unknown) {
      this.errorMessage.set(orderErrorMessage(error));
    } finally {
      if (showLoading) {
        this.isLoading.set(false);
      }
    }
  }

  protected async openOrder(id: string): Promise<void> {
    this.selectedOrderId.set(id);
    this.selectedOrder.set(null);
    this.orderEvents.set([]);
    this.drawerTab.set('details');
    this.reviewNote.set('');
    this.drawerErrorMessage.set(null);
    this.historyErrorMessage.set(null);
    this.transitionErrorMessage.set(null);
    this.isDrawerLoading.set(true);

    try {
      try {
        const order = await this.ordersService.loadOrder(id);
        if (this.selectedOrderId() !== id) {
          return;
        }
        this.selectedOrder.set(order);
        this.reviewNote.set(order.reviewNote ?? '');
      } catch (error: unknown) {
        if (this.selectedOrderId() === id) {
          this.drawerErrorMessage.set(orderErrorMessage(error));
        }
        return;
      }

      try {
        const events = await this.ordersService.loadOrderEvents(id);
        if (this.selectedOrderId() === id) {
          this.orderEvents.set(events);
        }
      } catch (error: unknown) {
        if (this.selectedOrderId() === id) {
          this.historyErrorMessage.set(orderErrorMessage(error));
        }
      }
    } finally {
      if (this.selectedOrderId() === id) {
        this.isDrawerLoading.set(false);
      }
    }
  }

  protected closeOrder(): void {
    this.selectedOrderId.set(null);
    this.selectedOrder.set(null);
    this.orderEvents.set([]);
    this.reviewNote.set('');
    this.transitionErrorMessage.set(null);
  }

  protected setDrawerTab(tab: CrmDetailTab): void {
    this.drawerTab.set(tab);
  }

  protected transitionsFor(order: OrderDetails): OrderStatus[] {
    const role = this.authStore.user()?.role;
    return role ? availableOrderTransitions(order.status, role) : [];
  }

  protected transitionLabel(status: OrderStatus): string {
    const labels: Partial<Record<OrderStatus, string>> = {
      submitted: 'Envoyer en révision',
      approved: 'Approuver la commande',
      changes_requested: 'Demander des modifications',
      in_production: 'Démarrer la production',
      dispatched: 'Marquer comme expédiée',
    };
    return labels[status] ?? orderStatusLabel(status);
  }

  protected async transitionSelectedOrder(nextStatus: OrderStatus): Promise<void> {
    const order = this.selectedOrder();
    if (!order || !this.transitionsFor(order).includes(nextStatus)) {
      this.transitionErrorMessage.set('Cette action n’est pas disponible pour cette commande.');
      return;
    }

    const note = nextStatus === 'changes_requested' ? this.reviewNote().trim() : '';
    if (nextStatus === 'changes_requested' && !note) {
      this.transitionErrorMessage.set('Ajoutez un commentaire pour indiquer les modifications demandées.');
      return;
    }

    this.transitionErrorMessage.set(null);
    this.isTransitioning.set(true);
    try {
      await this.ordersService.transitionOrder(order.id, order.status, nextStatus, note);
      await this.loadOrders(false);
      if (this.selectedOrderId() === order.id) {
        await this.openOrder(order.id);
      }
    } catch (error: unknown) {
      this.transitionErrorMessage.set(orderErrorMessage(error));
    } finally {
      this.isTransitioning.set(false);
    }
  }

  protected updateSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchQuery.set(event.target.value);
    }
  }

  protected updateStatusFilter(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      const selectedStatus = this.statuses.find((status) => status === target.value);
      this.statusFilter.set(selectedStatus ?? 'all');
    }
  }

  protected updateAgentFilter(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      const selectedAgent = this.agentOptions().find((agent) => agent.id === target.value);
      this.agentFilter.set(selectedAgent?.id ?? 'all');
    }
  }

  protected updateReviewNote(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.reviewNote.set(event.target.value);
    }
  }
}
