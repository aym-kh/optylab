import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import type { OrderSummary } from '../../../shared/types';
import { formatOrderDate, formatTnd, orderErrorMessage, orderStatusLabel } from '../../../util/helpers';
import { OrdersService } from '../../../core/services/orders.service';

@Component({
  selector: 'app-orders-list',
  imports: [RouterLink, TableModule],
  templateUrl: './orders-list.component.html',
})
export class OrdersListComponent implements OnInit {
  private readonly ordersService = inject(OrdersService);

  readonly orders = signal<OrderSummary[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly searchQuery = signal('');

  protected readonly statusLabel = orderStatusLabel;
  protected readonly formatDate = formatOrderDate;
  protected readonly formatTnd = formatTnd;

  readonly filteredOrders = computed(() => {
    const query = this.searchQuery().trim().toLocaleLowerCase();
    if (!query) {
      return this.orders();
    }

    return this.orders().filter((order) =>
      [
        order.orderNumber,
        order.opticianName,
        order.lensName,
        this.statusLabel(order.status),
      ].some((value) => value.toLocaleLowerCase().includes(query)),
    );
  });

  ngOnInit(): void {
    void this.loadOrders();
  }

  protected async loadOrders(): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      this.orders.set(await this.ordersService.loadOrders());
    } catch (error: unknown) {
      this.errorMessage.set(orderErrorMessage(error));
    } finally {
      this.isLoading.set(false);
    }
  }

  protected updateSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchQuery.set(event.target.value);
    }
  }

}
