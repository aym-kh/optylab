import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type {
  CreateOrderInput,
  EyePrescriptionForm,
  FrameType,
  FrameTypeOption,
  LensOption,
  OrderDetails,
  OpticianOption,
} from '../../../shared/types';
import {
  controlErrorMessage,
  formatOrderDate,
  formatTnd as formatTndHelper,
  frameTypeLabel,
  hundredthStepValidator,
  integerValidator,
  lensDesignLabel,
  orderErrorMessage,
  orderStatusLabel,
  quarterStepValidator,
  roundTnd,
  shouldShowControlError,
  toPrescriptionEye,
} from '../../../util/helpers';
import { AuthStore } from '../../../core/auth/auth.store';
import { OrdersService } from '../../../core/services/orders.service';

@Component({
  selector: 'app-order-configurator',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './order-configurator.component.html',
})
export class OrderConfiguratorComponent implements OnInit {
  readonly authStore = inject(AuthStore);
  private readonly ordersService = inject(OrdersService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly currentStep = signal(0);
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly loadErrorMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly opticians = signal<OpticianOption[]>([]);
  readonly lenses = signal<LensOption[]>([]);
  readonly order = signal<OrderDetails | null>(null);
  readonly orderId = signal<string | null>(null);
  readonly canEdit = computed(() => {
    const order = this.order();
    return !order || (
      (order.status === 'draft' || order.status === 'changes_requested')
      && this.opticians().some(({ id }) => id === order.opticianId)
      && this.lenses().some(({ id }) => id === order.lensId)
    );
  });
  readonly readOnlyOrder = computed(() => {
    const order = this.order();
    return order && !this.canEdit() ? order : null;
  });

  readonly maxDiscountPct = this.authStore.user()?.role === 'team_lead' ? 30 : 10;

  protected readonly steps = [
    { title: 'Client & monture', caption: 'Opticien, type de monture' },
    { title: 'Prescription', caption: 'Correction OD et OS' },
    { title: 'Verres', caption: 'Design, indice et traitements' },
    { title: 'Tarification', caption: 'Remise et notes de fabrication' },
  ];

  protected readonly eyes = [
    { key: 'od', label: 'OD — Œil droit' },
    { key: 'os', label: 'OS — Œil gauche' },
  ] as const;

  protected readonly prescriptionFields = [
    { key: 'sph', label: 'Sphère', min: -20, max: 20, step: 0.25 },
    { key: 'cyl', label: 'Cylindre', min: -12, max: 12, step: 0.25 },
    { key: 'axis', label: 'Axe', min: 0, max: 180, step: 1 },
    { key: 'add', label: 'Addition', min: 0, max: 4, step: 0.25 },
    { key: 'pd', label: 'Écart pupillaire', min: 20, max: 40, step: 0.25 },
  ] as const;

  protected readonly frameTypes: FrameTypeOption[] = [
    { value: 'full_rim', label: 'Cerclée' },
    { value: 'semi_rimless', label: 'Demi-cerclée' },
    { value: 'rimless', label: 'Percée' },
  ];

  protected readonly designLabel = lensDesignLabel;
  protected readonly formatTnd = formatTndHelper;
  protected readonly formatDate = formatOrderDate;
  protected readonly statusLabel = orderStatusLabel;
  protected readonly frameLabel = frameTypeLabel;
  protected readonly shouldShowError = shouldShowControlError;
  protected readonly errorFor = controlErrorMessage;

  protected readonly coatingOptions = [
    { value: 'anti_reflective', label: 'Anti-reflet', detail: 'Réduit les reflets parasites' },
    { value: 'blue_light', label: 'Filtre lumière bleue', detail: 'Pour les écrans et le confort visuel' },
    { value: 'photochromic', label: 'Photochromique', detail: 'Teinte variable selon la lumière' },
    { value: 'scratch_resistant', label: 'Durci', detail: 'Protection renforcée contre les rayures' },
  ];

  readonly form = new FormGroup({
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

    try {
      const orderId = this.route.snapshot.paramMap.get('id');
      this.orderId.set(orderId);
      const [options, order] = await Promise.all([
        this.ordersService.loadOptions(),
        orderId ? this.ordersService.loadOrder(orderId) : Promise.resolve(null),
      ]);
      this.opticians.set(options.opticians);
      this.lenses.set(options.lenses);
      if (order) {
        this.form.enable({ emitEvent: false });
        this.order.set(order);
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
    this.currentStep.update((current) => Math.min(current + 1, this.steps.length - 1));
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

  protected hasCoating(value: string): boolean {
    return this.form.controls.coatings.value.includes(value);
  }

  protected async saveOrder(submitForReview: boolean): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.currentStep.set(this.firstInvalidStep());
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
