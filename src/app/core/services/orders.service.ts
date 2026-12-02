import { Injectable } from '@angular/core';
import {
  parseLenses,
  parseOpticians,
  parseOrderDetails,
  parseOrderEvents,
  parseOrderNotes,
  parseOrderSummaries,
  isAllowedOrderTransition,
} from '../../util/helpers';
import type {
  CreateOrderInput,
  CreatedOrder,
  OrderDetails,
  OrderEvent,
  OrderNote,
  OrderOptions,
  OrderReviewDecision,
  OrderStatus,
  OrderSummary,
} from '../../shared/types';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  constructor(private readonly supabase: SupabaseService) {}

  async loadOrders(): Promise<OrderSummary[]> {
    const { data, error } = await this.supabase.client
      .from('orders')
      .select(
        'id, order_number, status, total_tnd, created_at, created_by, created_by_profile:profiles!orders_created_by_fkey(full_name), opticians(name), lens_catalog(name)',
      )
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
        'id, order_number, status, created_at, optician_id, lens_id, frame_type, prescription, coatings, discount_pct, subtotal_tnd, total_tnd, lab_notes, review_note, opticians(name), lens_catalog(name)',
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

  async loadOrderEvents(orderId: string): Promise<OrderEvent[]> {
    const { data, error } = await this.supabase.client
      .from('order_events')
      .select('id, from_status, to_status, note, created_at, profiles(full_name)')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`Impossible de charger l’historique de la commande : ${error.message}`);
    }

    return parseOrderEvents(data);
  }

  async loadOrderNotes(orderId: string): Promise<OrderNote[]> {
    const { data, error } = await this.supabase.client
      .from('order_notes')
      .select('id, order_id, author_id, author_name, note, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Impossible de charger les notes de la commande : ${error.message}`);
    }

    return parseOrderNotes(data);
  }

  async addOrderNote(orderId: string, note: string): Promise<OrderNote> {
    const trimmedNote = note.trim();
    if (!trimmedNote || trimmedNote.length > 1000) {
      throw new Error('Une note doit contenir entre 1 et 1 000 caractères.');
    }

    const { data, error } = await this.supabase.client
      .from('order_notes')
      .insert({ order_id: orderId, note: trimmedNote })
      .select('id, order_id, author_id, author_name, note, created_at')
      .single();

    if (error) {
      throw new Error(`Impossible d’enregistrer la note : ${error.message}`);
    }

    const [createdNote] = parseOrderNotes([data]);
    if (!createdNote) {
      throw new Error('La base de données n’a pas retourné la note enregistrée.');
    }

    return createdNote;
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

  async reviewOrder(
    id: string,
    decision: OrderReviewDecision,
    reviewNote: string,
  ): Promise<void> {
    const trimmedNote = reviewNote.trim();
    if (decision === 'changes_requested' && !trimmedNote) {
      throw new Error('Un commentaire est requis pour demander des modifications.');
    }

    const { data, error } = await this.supabase.client
      .from('orders')
      .update({
        status: decision,
        review_note: decision === 'changes_requested' ? trimmedNote : null,
      })
      .eq('id', id)
      .select('id')
      .single();

    if (error) {
      throw new Error(`Impossible d’enregistrer la décision de révision : ${error.message}`);
    }

    if (!data || typeof data.id !== 'string') {
      throw new Error('La base de données n’a pas confirmé la décision de révision.');
    }
  }

  async transitionOrder(
    id: string,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
    reviewNote = '',
  ): Promise<void> {
    if (!isAllowedOrderTransition(currentStatus, nextStatus)) {
      throw new Error('Cette transition de commande n’est pas autorisée.');
    }

    const trimmedNote = reviewNote.trim();
    if (nextStatus === 'changes_requested' && !trimmedNote) {
      throw new Error('Un commentaire est requis pour demander des modifications.');
    }

    const updates = {
      status: nextStatus,
      ...(nextStatus === 'changes_requested'
        ? { review_note: trimmedNote }
        : nextStatus === 'approved'
          ? { review_note: null }
          : {}),
    };
    const { data, error } = await this.supabase.client
      .from('orders')
      .update(updates)
      .eq('id', id)
      .eq('status', currentStatus)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new Error(`Impossible de faire avancer la commande : ${error.message}`);
    }

    if (!data || typeof data.id !== 'string') {
      throw new Error('La commande a changé ou n’est plus accessible. Rechargez la page et réessayez.');
    }
  }
}
