-- Update Rose Bloom template to ₹100 (10000 paise) and 1 credit, keeping original sort_order (1)
UPDATE templates
SET
  price = 10000,
  credit_cost = 1,
  sort_order = 1
WHERE slug = 'rose-bloom-wedding';
