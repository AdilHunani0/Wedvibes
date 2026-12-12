-- Insert Royal Navy Door Wedding Template
INSERT INTO templates (name, slug, category, tier, price, credit_cost, html_file_path, features, is_active, sort_order)
VALUES (
  'Royal Navy Door',
  'royal-navy-door',
  'wedding',
  'premium',
  49900,
  3,
  '/templates/royal-navy-door.html',
  ARRAY[
    'Royal mandala door opening',
    'Single-day wedding showcase',
    '6-frame polaroid photo wall',
    'Google Maps directions',
    'Family blessings & RSVP'
  ],
  true,
  10
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  tier = EXCLUDED.tier,
  price = EXCLUDED.price,
  credit_cost = EXCLUDED.credit_cost,
  html_file_path = EXCLUDED.html_file_path,
  features = EXCLUDED.features,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;
