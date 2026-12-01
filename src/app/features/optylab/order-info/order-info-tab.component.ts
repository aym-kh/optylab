import { Component, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type {
  FrameTypeOption,
  LensOption,
  OpticianOption,
  OrderConfiguratorForm,
  OrderDetails,
} from '../../../shared/types';
import {
  controlErrorMessage,
  formatOrderDate,
  formatTnd,
  frameTypeLabel,
  lensDesignLabel,
  orderStatusLabel,
  shouldShowControlError,
} from '../../../util/helpers';

@Component({
  selector: 'app-order-info-tab',
  imports: [ReactiveFormsModule],
  templateUrl: './order-info-tab.component.html',
})
export class OrderInfoTabComponent {
  readonly form = input.required<OrderConfiguratorForm>();
  readonly readOnlyOrder = input<OrderDetails | null>(null);
  readonly opticians = input.required<OpticianOption[]>();
  readonly lenses = input.required<LensOption[]>();
  readonly selectedOptician = input<OpticianOption | undefined>();
  readonly selectedLens = input<LensOption | undefined>();
  readonly currentStep = input.required<number>();
  readonly maxDiscountPct = input.required<number>();
  readonly subtotalTnd = input.required<number>();
  readonly discountAmountTnd = input.required<number>();
  readonly totalTnd = input.required<number>();

  readonly nextStep = output<void>();
  readonly previousStep = output<void>();
  readonly copyOdToOs = output<void>();
  readonly toggleCoating = output<string>();

  protected readonly steps = [
    { title: 'Client & monture', caption: 'Opticien, type de monture' },
    { title: 'Prescription', caption: 'Correction OD et OS' },
    { title: 'Verres', caption: 'Design, indice et traitements' },
    { title: 'Tarification', caption: 'Remise commerciale' },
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

  protected readonly coatingOptions = [
    { value: 'anti_reflective', label: 'Anti-reflet', detail: 'Réduit les reflets parasites' },
    { value: 'blue_light', label: 'Filtre lumière bleue', detail: 'Pour les écrans et le confort visuel' },
    { value: 'photochromic', label: 'Photochromique', detail: 'Teinte variable selon la lumière' },
    { value: 'scratch_resistant', label: 'Durci', detail: 'Protection renforcée contre les rayures' },
  ];

  protected readonly designLabel = lensDesignLabel;
  protected readonly formatDate = formatOrderDate;
  protected readonly formatTnd = formatTnd;
  protected readonly frameLabel = frameTypeLabel;
  protected readonly statusLabel = orderStatusLabel;
  protected readonly shouldShowError = shouldShowControlError;
  protected readonly errorFor = controlErrorMessage;

  protected hasCoating(value: string): boolean {
    return this.form().controls.coatings.value.includes(value);
  }
}
