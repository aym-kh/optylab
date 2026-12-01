insert into public.opticians (account_code, name, city, tier, email)
values
  ('OPT-SFX-01', 'Optique El Medina', 'Sfax', 'gold', 'contact@elmedina.demo'),
  ('OPT-SFX-02', 'Vision du Sud', 'Sfax', 'silver', 'contact@visiondusud.demo'),
  ('OPT-TUN-01', 'Optique Carthage', 'Tunis', 'gold', 'contact@carthage.demo'),
  ('OPT-TUN-02', 'Vision Centrale', 'Tunis', 'standard', 'contact@visioncentrale.demo'),
  ('OPT-SOU-01', 'Optique du Sahel', 'Sousse', 'silver', 'contact@sahel.demo'),
  ('OPT-SOU-02', 'Les Lunettes de Sousse', 'Sousse', 'standard', 'contact@lunettes-sousse.demo')
on conflict (account_code) do update
set
  name = excluded.name,
  city = excluded.city,
  tier = excluded.tier,
  email = excluded.email;

insert into public.lens_catalog (
  sku,
  name,
  design_type,
  refractive_index,
  base_price_tnd,
  lead_time_hours,
  is_active
)
values
  ('AERO-SV-150', 'AeroPro Single Vision', 'single_vision', '1.50', 75.000, 24, true),
  ('AERO-SV-160', 'AeroPro Single Vision Plus', 'single_vision', '1.60', 95.000, 36, true),
  ('AERO-SV-167', 'AeroPro Thin Single Vision', 'single_vision', '1.67', 145.000, 48, true),
  ('AERO-SV-174', 'AeroPro Ultra Thin', 'single_vision', '1.74', 195.000, 72, true),
  ('ROD-PROG-160', 'Rodenstock FreeForm', 'progressive', '1.60', 320.000, 72, true),
  ('ROD-PROG-167', 'Rodenstock FreeForm Thin', 'progressive', '1.67', 390.000, 96, true),
  ('DIGI-BLUE-160', 'Digital BlueCut', 'single_vision', '1.60', 145.000, 48, true),
  ('MYO-KIDS-160', 'MyopiaControl Kids', 'myopia_control', '1.60', 260.000, 96, true)
on conflict (sku) do update
set
  name = excluded.name,
  design_type = excluded.design_type,
  refractive_index = excluded.refractive_index,
  base_price_tnd = excluded.base_price_tnd,
  lead_time_hours = excluded.lead_time_hours,
  is_active = excluded.is_active;
