import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import type {
  CreateOrderInput,
  EyePrescriptionForm,
  FrameType,
  LensOption,
  OrderDetails,
  OrderConfiguratorForm,
  OrderEvent,
  OrderNote,
  OrderReviewDecision,
  OpticianOption,
} from '../../../shared/types';
import {
  hundredthStepValidator,
  integerValidator,
  orderErrorMessage,
  quarterStepValidator,
  roundTnd,
  toPrescriptionEye,
} from '../../../util/helpers';
import { AuthStore } from '../../../core/auth/auth.store';
import { OrdersService } from '../../../core/services/orders.service';
import { OrderHistoryTabComponent } from '../order-history/order-history-tab.component';
import { OrderInfoTabComponent } from '../order-info/order-info-tab.component';
import { OrderNotesTabComponent } from '../order-notes/order-notes-tab.component';

@Component({
  selector: 'app-order-configurator',
  imports: [
    RouterLink,
    TabsModule,
    OrderInfoTabComponent,
    OrderHistoryTabComponent,
    OrderNotesTabComponent,
  ],
  templateUrl: './order-configurator.component.html',
})
export class OrderConfiguratorComponent implements OnInit {
  readonly authStore = inject(AuthStore);
  private readonly ordersService = inject(OrdersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly currentStep = signal(0);
  readonly activeTab = signal('info');
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly loadErrorMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly opticians = signal<OpticianOption[]>([]);
  readonly lenses = signal<LensOption[]>([]);
  readonly order = signal<OrderDetails | null>(null);
  readonly orderId = signal<string | null>(null);
  readonly orderEvents = signal<OrderEvent[]>([]);
  readonly eventsErrorMessage = signal<string | null>(null);
  readonly orderNotes = signal<OrderNote[]>([]);
  readonly notesLoading = signal(false);
  readonly notesErrorMessage = signal<string | null>(null);
  readonly isAddingNote = signal(false);
  readonly newOrderNote = signal('');
  readonly reviewNote = signal('');
  readonly isReviewing = signal(false);
  readonly isTeamLead = computed(() => this.authStore.user()?.role === 'team_lead');
  readonly canEdit = computed(() => {
    const order = this.order();
    return !order || (
      (this.isTeamLead() || order.status === 'draft' || order.status === 'changes_requested')
      && this.opticians().some(({ id }) => id === order.opticianId)
      && this.lenses().some(({ id }) => id === order.lensId)
    );
  });
  readonly canSubmitForReview = computed(() => {
    const status = this.order()?.status;
    return status === undefined || status === 'draft' || status === 'changes_requested';
  });
  readonly readOnlyOrder = computed(() => {
    const order = this.order();
    return order && !this.canEdit() ? order : null;
  });

  readonly maxDiscountPct = this.authStore.user()?.role === 'team_lead' ? 30 : 10;

  readonly form: OrderConfiguratorForm = new FormGroup({
    opticianId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    frameType: new FormControl<FrameType>('full_rim', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    prescription: new FormGroup({
      od: this.createEyeForm(),
      os: this.createEyeForm(),
    }),
    lensId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    coatings: new FormControl<string[]>([], { nonNullable: true }),
    discountPct: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0), Validators.max(this.maxDiscountPct), hundredthStepValidator],
    }),
    labNotes: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
  });

  ngOnInit(): void {
    void this.loadData();
  }

  get selectedOptician(): OpticianOption | undefined {
    return this.opticians().find(({ id }) => id === this.form.controls.opticianId.value);
  }

  get selectedLens(): LensOption | undefined {
    return this.lenses().find(({ id }) => id === this.form.controls.lensId.value);
  }

  get subtotalTnd(): number {
    return this.selectedLens?.basePriceTnd ?? 0;
  }

  get discountAmountTnd(): number {
    return roundTnd(this.subtotalTnd * this.form.controls.discountPct.value / 100);
  }

  get totalTnd(): number {
    return roundTnd(this.subtotalTnd - this.discountAmountTnd);
  }

  protected async loadOptions(): Promise<void> {
    await this.loadData();
  }

  protected async loadData(): Promise<void> {
    this.isLoading.set(true);
    this.loadErrorMessage.set(null);
    this.eventsErrorMessage.set(null);
    this.notesErrorMessage.set(null);
    this.notesLoading.set(false);

    try {
      const orderId = this.route.snapshot.paramMap.get('id');
      this.orderId.set(orderId);
      this.orderEvents.set([]);
      this.orderNotes.set([]);
      const [options, order] = await Promise.all([
        this.ordersService.loadOptions(),
        orderId ? this.ordersService.loadOrder(orderId) : Promise.resolve(null),
      ]);
      this.opticians.set(options.opticians);
      this.lenses.set(options.lenses);
      this.order.set(order);
      if (order) {
        this.form.enable({ emitEvent: false });
        this.reviewNote.set(order.reviewNote ?? '');
        this.form.patchValue({
          opticianId: order.opticianId,
          frameType: order.frameType,
          prescription: order.prescription,
          lensId: order.lensId,
          coatings: order.coatings,
          discountPct: order.discountPct,
          labNotes: order.labNotes,
        });
        if (!this.canEdit()) {
          this.form.disable({ emitEvent: false });
        }
        try {
          this.orderEvents.set(await this.ordersService.loadOrderEvents(order.id));
        } catch (error: unknown) {
          this.eventsErrorMessage.set(orderErrorMessage(error));
        }
        this.notesLoading.set(true);
        try {
          this.orderNotes.set(await this.ordersService.loadOrderNotes(order.id));
        } catch (error: unknown) {
          this.notesErrorMessage.set(orderErrorMessage(error));
        } finally {
          this.notesLoading.set(false);
        }
      }
    } catch (error: unknown) {
      this.loadErrorMessage.set(orderErrorMessage(error));
    } finally {
      this.isLoading.set(false);
    }
  }

  protected goToNextStep(): void {
    const step = this.currentStep();
    const controls = this.controlsForStep(step);

    if (controls.some((control) => control.invalid)) {
      controls.forEach((control) => control.markAllAsTouched());
      return;
    }

    this.errorMessage.set(null);
    this.currentStep.update((current) => Math.min(current + 1, 3));
  }

  protected goToPreviousStep(): void {
    this.errorMessage.set(null);
    this.currentStep.update((current) => Math.max(current - 1, 0));
  }

  protected copyOdToOs(): void {
    this.form.controls.prescription.controls.os.patchValue(
      this.form.controls.prescription.controls.od.getRawValue(),
    );
    this.form.controls.prescription.controls.os.markAsDirty();
  }

  protected toggleCoating(value: string): void {
    const coatings = this.form.controls.coatings.value;
    this.form.controls.coatings.setValue(
      coatings.includes(value)
        ? coatings.filter((coating) => coating !== value)
        : [...coatings, value],
    );
    this.form.controls.coatings.markAsDirty();
  }

  protected async saveOrder(submitForReview: boolean): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (submitForReview && !this.canSubmitForReview()) {
      this.errorMessage.set('Cette commande ne peut pas être envoyée en révision depuis son statut actuel.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (this.form.controls.labNotes.invalid && !this.form.controls.discountPct.invalid) {
        this.activeTab.set('notes');
      } else {
        this.activeTab.set('info');
        this.currentStep.set(this.firstInvalidStep());
      }
      return;
    }

    const user = this.authStore.user();
    const lens = this.selectedLens;
    if (!user || !lens) {
      this.errorMessage.set('Votre session ou le verre sélectionné est introuvable. Rechargez la page et réessayez.');
      return;
    }

    const input: CreateOrderInput = {
      opticianId: this.form.controls.opticianId.value,
      lensId: lens.id,
      frameType: this.form.controls.frameType.value,
      prescription: {
        od: toPrescriptionEye(this.form.controls.prescription.controls.od.getRawValue()),
        os: toPrescriptionEye(this.form.controls.prescription.controls.os.getRawValue()),
      },
      coatings: this.form.controls.coatings.value,
      discountPct: this.form.controls.discountPct.value,
      subtotalTnd: roundTnd(this.subtotalTnd),
      totalTnd: this.totalTnd,
      labNotes: this.form.controls.labNotes.value.trim(),
    };

    this.isSaving.set(true);
    try {
      const orderId = this.orderId();
      const order = orderId
        ? await this.ordersService.updateOrder(orderId, input, submitForReview)
        : await this.ordersService.createOrder(user.id, input, submitForReview);
      if (orderId) {
        await this.router.navigateByUrl('/dashboard/optylab/orders');
        return;
      }
      this.successMessage.set(
        order.submitted
          ? `La commande ${order.orderNumber} a été envoyée en révision.`
          : `Le brouillon ${order.orderNumber} a été enregistré.`,
      );
      this.resetForm();
    } catch (error: unknown) {
      this.errorMessage.set(orderErrorMessage(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  protected updateReviewNote(event: Event): void {
    if (event.target instanceof HTMLTextAreaElement) {
      this.reviewNote.set(event.target.value);
    }
  }

  protected async addOrderNote(note: string): Promise<void> {
    const order = this.order();
    if (!this.isTeamLead() || !order) {
      this.errorMessage.set('Vous ne pouvez pas ajouter de note à cette commande.');
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.isAddingNote.set(true);
    try {
      const createdNote = await this.ordersService.addOrderNote(order.id, note);
      this.orderNotes.update((notes) => [createdNote, ...notes]);
      this.notesErrorMessage.set(null);
      this.newOrderNote.set('');
      this.successMessage.set('La note a été ajoutée à la commande.');
    } catch (error: unknown) {
      this.errorMessage.set(orderErrorMessage(error));
    } finally {
      this.isAddingNote.set(false);
    }
  }

  protected async decideOrder(decision: OrderReviewDecision): Promise<void> {
    const order = this.order();
    if (!this.isTeamLead() || !order || order.status !== 'submitted') {
      this.errorMessage.set('Vous ne pouvez pas réviser cette commande.');
      return;
    }

    if (this.form.dirty) {
      this.errorMessage.set('Enregistrez les modifications de la commande avant de prendre une décision.');
      return;
    }

    const note = this.reviewNote().trim();
    if (decision === 'changes_requested' && !note) {
      this.errorMessage.set('Ajoutez un commentaire pour indiquer les modifications demandées.');
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.isReviewing.set(true);
    try {
      await this.ordersService.reviewOrder(order.id, decision, note);
      this.successMessage.set(
        decision === 'approved'
          ? `La commande ${order.orderNumber} a été approuvée.`
          : `Les modifications demandées ont été enregistrées pour ${order.orderNumber}.`,
      );
      await this.loadData();
    } catch (error: unknown) {
      this.errorMessage.set(orderErrorMessage(error));
    } finally {
      this.isReviewing.set(false);
    }
  }

  protected setActiveTab(value: string | number): void {
    this.activeTab.set(String(value));
  }

  private createEyeForm(): EyePrescriptionForm {
    return new FormGroup({
      sph: new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(-20), Validators.max(20), quarterStepValidator],
      }),
      cyl: new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(-12), Validators.max(12), quarterStepValidator],
      }),
      axis: new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(0), Validators.max(180), integerValidator],
      }),
      add: new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(0), Validators.max(4), quarterStepValidator],
      }),
      pd: new FormControl<number | null>(null, {
        validators: [Validators.required, Validators.min(20), Validators.max(40), quarterStepValidator],
      }),
    });
  }

  private controlsForStep(step: number): AbstractControl[] {
    switch (step) {
      case 0:
        return [this.form.controls.opticianId, this.form.controls.frameType];
      case 1:
        return [this.form.controls.prescription];
      case 2:
        return [this.form.controls.lensId];
      default:
        return [this.form.controls.discountPct, this.form.controls.labNotes];
    }
  }

  private firstInvalidStep(): number {
    if (this.form.controls.opticianId.invalid || this.form.controls.frameType.invalid) {
      return 0;
    }
    if (this.form.controls.prescription.invalid) {
      return 1;
    }
    if (this.form.controls.lensId.invalid) {
      return 2;
    }
    return 3;
  }

  private resetForm(): void {
    this.activeTab.set('info');
    this.form.reset({
      opticianId: '',
      frameType: 'full_rim',
      prescription: {
        od: { sph: null, cyl: null, axis: null, add: null, pd: null },
        os: { sph: null, cyl: null, axis: null, add: null, pd: null },
      },
      lensId: '',
      coatings: [],
      discountPct: 0,
      labNotes: '',
    });
    this.currentStep.set(0);
  }
}
