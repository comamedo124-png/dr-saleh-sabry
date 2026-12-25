DO $$
BEGIN
  CREATE TYPE public.catalog_product_type AS ENUM (
    'MEDICINE',
    'SUPPLEMENT',
    'DEVICE',
    'COSMETIC',
    'PERSONAL_CARE',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.catalog_source AS ENUM ('EDA', 'SUPPLIER', 'MANUAL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.stock_movement_type AS ENUM (
    'OPENING_BALANCE',
    'RECEIPT',
    'ORDER_OUT',
    'ORDER_RETURN',
    'ADJUSTMENT',
    'STOCK_COUNT',
    'WASTE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.catalog_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  generic_name text,
  brand_name text,
  strength text,
  dosage_form text,
  manufacturer text,
  category_label text,
  product_type public.catalog_product_type NOT NULL DEFAULT 'OTHER',
  registration_number text,
  official_retail_price numeric(12, 2),
  price_verified_at timestamptz,
  source public.catalog_source NOT NULL DEFAULT 'MANUAL',
  source_reference text,
  requires_prescription boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_products_official_price_nonnegative
    CHECK (official_retail_price IS NULL OR official_retail_price >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS catalog_products_source_reference_key
  ON public.catalog_products (source, source_reference);
CREATE INDEX IF NOT EXISTS catalog_products_name_idx
  ON public.catalog_products (name);
CREATE INDEX IF NOT EXISTS catalog_products_registration_number_idx
  ON public.catalog_products (registration_number);

CREATE TABLE IF NOT EXISTS public.product_barcodes (
  barcode text PRIMARY KEY,
  catalog_product_id uuid NOT NULL
    REFERENCES public.catalog_products(id) ON DELETE CASCADE,
  packaging_label text,
  units_per_pack integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_barcodes_units_per_pack_positive CHECK (units_per_pack > 0),
  CONSTRAINT product_barcodes_nonempty CHECK (btrim(barcode) <> '')
);
CREATE INDEX IF NOT EXISTS product_barcodes_catalog_product_id_idx
  ON public.product_barcodes (catalog_product_id);

ALTER TABLE public.medicines
  ADD COLUMN IF NOT EXISTS catalog_product_id uuid;

DO $$
BEGIN
  ALTER TABLE public.medicines
    ADD CONSTRAINT medicines_catalog_product_id_fkey
    FOREIGN KEY (catalog_product_id)
    REFERENCES public.catalog_products(id)
    ON DELETE SET NULL;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS medicines_catalog_product_id_key
  ON public.medicines (catalog_product_id);

INSERT INTO public.catalog_products (
  id,
  name,
  generic_name,
  product_type,
  requires_prescription,
  source
)
SELECT
  medicine.id,
  medicine.name,
  medicine.generic_name,
  'MEDICINE',
  medicine.requires_prescription,
  'MANUAL'
FROM public.medicines AS medicine
ON CONFLICT (id) DO NOTHING;

UPDATE public.medicines
SET catalog_product_id = id
WHERE catalog_product_id IS NULL;

INSERT INTO public.product_barcodes (
  barcode,
  catalog_product_id,
  packaging_label,
  units_per_pack
)
SELECT
  medicine.barcode,
  medicine.catalog_product_id,
  'عبوة',
  1
FROM public.medicines AS medicine
WHERE medicine.barcode IS NOT NULL
  AND medicine.catalog_product_id IS NOT NULL
ON CONFLICT (barcode) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL
    REFERENCES public.inventory_batches(id) ON DELETE RESTRICT,
  movement_type public.stock_movement_type NOT NULL,
  quantity_change integer NOT NULL,
  reference_type text,
  reference_id text,
  performed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_movements_nonzero_quantity CHECK (quantity_change <> 0)
);
CREATE INDEX IF NOT EXISTS stock_movements_batch_created_idx
  ON public.stock_movements (batch_id, created_at);
CREATE INDEX IF NOT EXISTS stock_movements_reference_idx
  ON public.stock_movements (reference_type, reference_id);

INSERT INTO public.stock_movements (
  batch_id,
  movement_type,
  quantity_change,
  note
)
SELECT
  batch.id,
  'OPENING_BALANCE',
  batch.quantity_available,
  'رصيد افتتاحي عند تفعيل سجل حركات المخزون'
FROM public.inventory_batches AS batch
WHERE batch.quantity_available > 0
  AND NOT EXISTS (
    SELECT 1
    FROM public.stock_movements AS movement
    WHERE movement.batch_id = batch.id
  );

ALTER TABLE public.catalog_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_barcodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.catalog_products FROM anon, authenticated;
REVOKE ALL ON TABLE public.product_barcodes FROM anon, authenticated;
REVOKE ALL ON TABLE public.stock_movements FROM anon, authenticated;
