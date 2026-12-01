import { Component, inject, OnInit, signal } from '@angular/core';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { AuthStore } from '../../../core/auth/auth.store';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  imports: [Button, Dialog, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  readonly authStore = inject(AuthStore);

  readonly isDemoDialogVisible = signal(false);

  protected today: string = '';

  protected cards = [
    {
      title: 'Drive',
      icon: { path: '/images/icons/drive.svg', alt: 'Drive' },
    },
    {
      title: 'Inventaire',
      icon: { path: '/images/icons/stock.svg', alt: 'Stock' },
    },
    {
      title: 'Trésorerie',
      icon: { path: '/images/icons/treasury.svg', alt: 'Finance' },
    },
    {
      title: 'Fournisseurs',
      icon: { path: '/images/icons/suppliers.svg', alt: 'Fournisseurs' },
    },
    {
      title: 'Clients',
      icon: { path: '/images/icons/clients.svg', alt: 'Clients' },
    },
    {
      title: 'Achats',
      icon: { path: '/images/icons/purchase.svg', alt: 'Achats' },
    },
    {
      title: 'Ventes',
      icon: { path: '/images/icons/sales.svg', alt: 'Ventes' },
    },
    {
      title: 'Retenue à la source',
      icon: { path: '/images/icons/rs.svg', alt: 'rs' },
    },
    {
      title: 'Mon Entreprise',
      icon: { path: '/images/icons/company.svg', alt: 'Entreprise' },
    },
    {
      title: 'Statistiques',
      icon: { path: '/images/icons/analysis.svg', alt: 'dtatistics' },
    },
    {
      title: 'Parametres',
      icon: { path: '/images/icons/settings.svg', alt: 'settings' },
    },
  ]

  ngOnInit(): void {
    this.today = this.formatToday();
  }

  protected showDemoDialog(): void {
    this.isDemoDialogVisible.set(true);
  }

  private formatToday(): string {
    const raw = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

}
