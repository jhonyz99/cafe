
-- Storage bucket for payment receipts
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', false);

CREATE POLICY "Users upload own receipts" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users read own receipts" ON storage.objects FOR SELECT
  USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Staff read all receipts" ON storage.objects FOR SELECT
  USING (bucket_id = 'receipts' AND (
    public.has_role(auth.uid(), 'cashier') OR public.has_role(auth.uid(), 'chef')
  ));
