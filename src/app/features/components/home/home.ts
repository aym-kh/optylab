import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthStore } from '../../../core/auth/auth.store';

@Component({
  selector: 'app-home',
  imports: [],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {

  readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected currentlyConnectedUser: string = 'N/A';

  protected today: string = '';

  protected cards = [
    {
      path: "drive",
      key: "drive",
      title: 'Drive',
      icon: { path: '/images/icons/drive.svg', alt: 'Drive' },
    },
    {
      path: "stock",
      key: "inventory",
      title: 'Inventaire',
      icon: { path: '/images/icons/stock.svg', alt: 'Stock' },
    },
    {
      path: "financials",
      key: "treasury",
      title: 'Trésorerie',
      icon: { path: '/images/icons/treasury.svg', alt: 'Finance' },
    },
    {
      path: "suppliers",
      key: "suppliers",
      title: 'Fournisseurs',
      icon: { path: '/images/icons/suppliers.svg', alt: 'Fournisseurs' },
    },
    {
      path: "clients",
      key: "clients",
      title: 'Clients',
      icon: { path: '/images/icons/clients.svg', alt: 'Clients' },
    },
    {
      path: "documents",
      key: "purchase",
      queries: { type: 'achats' },
      title: 'Achats',
      icon: { path: '/images/icons/purchase.svg', alt: 'Achats' },
    },
    {
      path: "documents",
      key: "sale",
      queries: { type: 'ventes' },
      title: 'Ventes',
      icon: { path: '/images/icons/sales.svg', alt: 'Ventes' },
    },
    {
      path: "rs",
      key: "rs",
      title: 'Retenue à la source',
      icon: { path: '/images/icons/rs.svg', alt: 'rs' },
    },
    {
      path: "my-company",
      key: "myCompany",
      title: 'Mon Entreprise',
      icon: { path: '/images/icons/company.svg', alt: 'Entreprise' },
    },
    {
      path: "dashboard",
      key: "analysis",
      title: 'Statistiques',
      icon: { path: '/images/icons/analysis.svg', alt: 'dtatistics' },
    },
    {
      path: "settings",
      key: "settings",
      title: 'Parametres',
      icon: { path: '/images/icons/settings.svg', alt: 'settings' },
    },
  ]

  ngOnInit(): void {
    this.today = this.formatToday();
  }

  private formatToday(): string {
    const raw = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  protected navigate(path: string, queries?: any) {
    this.router.navigate([path, (queries) ?? { queryParams: { ...queries } }]);
  }
}
