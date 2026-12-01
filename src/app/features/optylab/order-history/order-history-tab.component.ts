import { Component, input } from '@angular/core';
import type { OrderEvent } from '../../../shared/types';
import { formatOrderEventDate, orderStatusLabel } from '../../../util/helpers';

@Component({
  selector: 'app-order-history-tab',
  templateUrl: './order-history-tab.component.html',
})
export class OrderHistoryTabComponent {
  readonly hasOrder = input.required<boolean>();
  readonly events = input.required<OrderEvent[]>();
  readonly errorMessage = input<string | null>(null);

  protected readonly statusLabel = orderStatusLabel;
  protected readonly formatEventDate = formatOrderEventDate;
}
