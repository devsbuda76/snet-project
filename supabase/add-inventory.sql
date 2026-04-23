-- ============================================================
-- Snet Learning Hub — Inventory / Stock Management
-- Run in Supabase SQL Editor
-- ============================================================

-- ── Inventory categories ──
CREATE TABLE IF NOT EXISTS inventory_categories (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  icon text DEFAULT 'Package',            -- lucide icon name hint
  created_at timestamptz DEFAULT now()
);

-- ── Inventory items ──
CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  category_id uuid REFERENCES inventory_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text DEFAULT '',
  sku text DEFAULT '',                    -- unique code / barcode / asset tag
  location text DEFAULT '',               -- room, building, storeroom
  quantity int NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  min_quantity int NOT NULL DEFAULT 0,    -- reorder threshold
  unit text DEFAULT 'units',              -- items, litres, kg, packs, etc.
  unit_cost numeric DEFAULT 0,            -- cost per unit (ZAR)
  supplier text DEFAULT '',
  condition text NOT NULL DEFAULT 'good' CHECK (condition IN ('new','good','fair','poor','damaged','disposed')),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','in_use','maintenance','disposed')),
  acquired_date date,
  warranty_expiry date,
  assigned_to text DEFAULT '',            -- teacher / room
  notes text DEFAULT '',
  image_url text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── Stock movement / audit log ──
CREATE TABLE IF NOT EXISTS inventory_movements (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  item_id uuid REFERENCES inventory_items(id) ON DELETE CASCADE NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('stock_in','stock_out','adjustment','transfer','disposed','returned')),
  quantity int NOT NULL,
  previous_quantity int NOT NULL DEFAULT 0,
  new_quantity int NOT NULL DEFAULT 0,
  reason text DEFAULT '',
  performed_by uuid REFERENCES auth.users(id),
  reference text DEFAULT '',              -- PO number / requisition ref
  created_at timestamptz DEFAULT now()
);

-- ── Indexes ──
CREATE INDEX IF NOT EXISTS idx_inventory_items_school ON inventory_items(school_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON inventory_items(category_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_status ON inventory_items(status);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_item ON inventory_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_school ON inventory_movements(school_id);
CREATE INDEX IF NOT EXISTS idx_inventory_categories_school ON inventory_categories(school_id);

-- ── Auto-update updated_at ──
CREATE OR REPLACE FUNCTION update_inventory_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inventory_items_updated ON inventory_items;
CREATE TRIGGER trg_inventory_items_updated
  BEFORE UPDATE ON inventory_items
  FOR EACH ROW EXECUTE FUNCTION update_inventory_updated_at();

-- ── RLS ──
ALTER TABLE inventory_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "School isolation for inventory_categories"
  ON inventory_categories FOR ALL
  USING  (school_id = get_my_school_id() OR get_my_role() = 'system_engineer')
  WITH CHECK (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

CREATE POLICY "School isolation for inventory_items"
  ON inventory_items FOR ALL
  USING  (school_id = get_my_school_id() OR get_my_role() = 'system_engineer')
  WITH CHECK (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

CREATE POLICY "School isolation for inventory_movements"
  ON inventory_movements FOR ALL
  USING  (school_id = get_my_school_id() OR get_my_role() = 'system_engineer')
  WITH CHECK (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

-- ── Realtime ──
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_categories;
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_items;
ALTER PUBLICATION supabase_realtime ADD TABLE inventory_movements;
