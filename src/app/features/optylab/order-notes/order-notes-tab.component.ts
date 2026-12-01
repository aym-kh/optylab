import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type {
  OrderConfiguratorForm,
  OrderDetails,
  OrderReviewDecision,
} from '../../../shared/types';
import { controlErrorMessage, shouldShowControlError } from '../../../util/helpers';

@Component({
  selector: 'app-order-notes-tab',
  imports: [ReactiveFormsModule],
  templateUrl: './order-notes-tab.component.html',
})
export class OrderNotesTabComponent {
  readonly form = input.required<OrderConfiguratorForm>();
  readonly order = input<OrderDetails | null>(null);
  readonly canEdit = input(false);
  readonly isTeamLead = input(false);
  readonly isReviewing = input(false);
  readonly reviewNote = input('');

  readonly reviewNoteChange = output<string>();
  readonly reviewDecision = output<OrderReviewDecision>();

  protected readonly shouldShowError = shouldShowControlError;
  protected readonly errorFor = controlErrorMessage;

  protected updateReviewNote(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.reviewNoteChange.emit(event.target.value);
    }
  }
}
