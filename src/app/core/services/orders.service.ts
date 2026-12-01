import { Injectable } from '@angular/core';
import {
  parseLenses,
  parseOpticians,
  parseOrderDetails,
  parseOrderSummaries,
} from '../../util/helpers';
import type {
  CreateOrderInput,
  CreatedOrder,
  OrderDetails,
  OrderOptions,
  OrderSummary,
} from '../../shared/types';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  constructor(private readonly supabase: SupabaseService) {}

  async loadOrders(): Promise<OrderSummary[]> {
    const { data, error } = await this.supabase.client
      .from('orders')
      .select('id, order_number, status, total_tnd, created_at, opticians(name), lens_catalog(name)')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Impossible de charger les commandes : ${error.message}`);
    }

    return parseOrderSummaries(data);
  }

  async loadOrder(id: string): Promise<OrderDetails> {
    const { data, error } = await this.supabase.client
      .from('orders')
      .select(
        'id, order_number, status, created_at, optician_id, lens_id, frame_type, prescription, coatings, discount_pct, subtotal_tnd, total_tnd, lab_notes, opticians(name), lens_catalog(name)',
      )
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`Impossible de charger la commande : ${error.message}`);
    }

    if (!data) {
      throw new Error('Commande introuvable ou inaccessible.');
    }

    return parseOrderDetails(data);
  }

  async loadOptions(): Promise<OrderOptions> {
    const [opticiansResult, lensesResult] = await Promise.all([
      this.supabase.client
        .from('opticians')
        .select('id, account_code, name, city, tier')
        .order('name'),
      this.supabase.client
        .from('lens_catalog')
        .select('id, sku, name, design_type, refractive_index, base_price_tnd, lead_time_hours')
        .eq('is_active', true)
        .order('name'),
    ]);

    if (opticiansResult.error) {
      throw new Error(`Impossible de charger les opticiens : ${opticiansResult.error.message}`);
    }

    if (lensesResult.error) {
      throw new Error(`Impossible de charger le catalogue de verres : ${lensesResult.error.message}`);
    }

    return {
      opticians: parseOpticians(opticiansResult.data),
      lenses: parseLenses(lensesResult.data),
    };
  }

  async createOrder(
    userId: string,
    input: CreateOrderInput,
    submitForReview: boolean,
  ): Promise<CreatedOrder> {
    const orderNumber = `ORD-${new Date().getFullYear()}-${globalThis.crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const { data, error } = await this.supabase.client
      .from('orders')
      .insert({
        order_number: orderNumber,
        optician_id: input.opticianId,
        created_by: userId,
        prescription: input.prescription,
        lens_id: input.lensId,
        coatings: input.coatings,
        frame_type: input.frameType,
        discount_pct: input.discountPct,
        subtotal_tnd: input.subtotalTnd,
        total_tnd: input.totalTnd,
        status: 'draft',
        lab_notes: input.labNotes,
      })
      .select('id, order_number')
      .single();

    if (error) {
      throw new Error(`Impossible d'enregistrer la commande : ${error.message}`);
    }

    if (!data || typeof data.id !== 'string' || typeof data.order_number !== 'string') {
      throw new Error('La base de données n’a pas retourné la commande enregistrée.');
    }

    if (submitForReview) {
      const { error: submitError } = await this.supabase.client
        .from('orders')
        .update({ status: 'submitted' })
        .eq('id', data.id);

      if (submitError) {
        throw new Error(
          `Le brouillon ${data.order_number} a été enregistré, mais son envoi en révision a échoué : ${submitError.message}`,
        );
      }
    }

    return {
      id: data.id,
      orderNumber: data.order_number,
      submitted: submitForReview,
    };
  }

  async updateOrder(
    id: string,
    input: CreateOrderInput,
    submitForReview: boolean,
  ): Promise<CreatedOrder> {
    const { data, error } = await this.supabase.client
      .from('orders')
      .update({
        optician_id: input.opticianId,
        prescription: input.prescription,
        lens_id: input.lensId,
        coatings: input.coatings,
        frame_type: input.frameType,
        discount_pct: input.discountPct,
        subtotal_tnd: input.subtotalTnd,
        total_tnd: input.totalTnd,
        lab_notes: input.labNotes,
        ...(submitForReview ? { status: 'submitted' } : {}),
      })
      .eq('id', id)
      .select('id, order_number')
      .single();

    if (error) {
      throw new Error(`Impossible de mettre à jour la commande : ${error.message}`);
    }

    if (!data || typeof data.id !== 'string' || typeof data.order_number !== 'string') {
      throw new Error('La base de données n’a pas retourné la commande mise à jour.');
    }

    return {
      id: data.id,
      orderNumber: data.order_number,
      submitted: submitForReview,
    };
  }
}
