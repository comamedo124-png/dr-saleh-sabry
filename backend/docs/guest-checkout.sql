ALTER TABLE public.orders
  ALTER COLUMN customer_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS delivery_address text;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_guest_contact_required;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_guest_contact_required
  CHECK (
    customer_id IS NOT NULL
    OR (
      NULLIF(BTRIM(contact_name), '') IS NOT NULL
      AND NULLIF(BTRIM(contact_phone), '') IS NOT NULL
      AND NULLIF(BTRIM(delivery_address), '') IS NOT NULL
    )
  );

CREATE OR REPLACE FUNCTION public.get_public_catalog()
RETURNS TABLE (
  id uuid,
  name text,
  generic_name text,
  description text,
  image_url text,
  requires_prescription boolean,
  available_quantity bigint,
  selling_price numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    medicine.id,
    medicine.name,
    medicine.generic_name,
    medicine.description,
    medicine.image_url,
    medicine.requires_prescription,
    COALESCE(
      SUM(batch.quantity) FILTER (
        WHERE batch.quantity > 0 AND batch.expiry_date > CURRENT_DATE
      ),
      0
    )::bigint,
    MIN(batch.selling_price) FILTER (
      WHERE batch.quantity > 0 AND batch.expiry_date > CURRENT_DATE
    )
  FROM public.medicines AS medicine
  LEFT JOIN public.inventory_batches AS batch
    ON batch.medicine_id = medicine.id
  WHERE medicine.is_active = true
  GROUP BY medicine.id;
$$;

REVOKE ALL ON FUNCTION public.get_public_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_catalog() TO anon, authenticated;
