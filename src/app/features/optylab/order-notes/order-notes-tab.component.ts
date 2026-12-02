import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type {
  OrderConfiguratorForm,
  OrderDetails,
  OrderEvent,
  OrderNote,
  OrderReviewDecision,
} from '../../../shared/types';
import {
  controlErrorMessage,
  formatOrderEventDate,
  shouldShowControlError,
} from '../../../util/helpers';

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
  readonly orderEvents = input<OrderEvent[]>([]);
  readonly notes = input<OrderNote[]>([]);
  readonly notesLoading = input(false);
  readonly notesErrorMessage = input<string | null>(null);
  readonly isAddingNote = input(false);
  readonly newOrderNote = input('');

  readonly newOrderNoteChange = output<string>();
  readonly addNote = output<string>();
  readonly reviewNoteChange = output<string>();
  readonly reviewDecision = output<OrderReviewDecision>();

  protected readonly shouldShowError = shouldShowControlError;
  protected readonly errorFor = controlErrorMessage;
  protected readonly formatDate = formatOrderEventDate;

  protected reviewRequestEvent(): OrderEvent | null {
    const reviewNote = this.order()?.reviewNote;
    if (!reviewNote) {
      return null;
    }

    const events = this.orderEvents();
    for (let index = events.length - 1; index >= 0; index--) {
      const event = events[index];
      if (event.toStatus === 'changes_requested' && event.note === reviewNote) {
        return event;
      }
    }

    return null;
  }

  protected shouldShowReviewNoteText(note: string): boolean {
    return this.notesLoading()
      || this.notesErrorMessage() !== null
      || !this.notes().some((internalNote) => internalNote.note === note);
  }

  protected updateNewOrderNote(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.newOrderNoteChange.emit(event.target.value);
    }
  }

  protected updateReviewNote(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.reviewNoteChange.emit(event.target.value);
    }
  }
}
