CREATE POLICY "dpia docs select own" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'dpia-documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "dpia docs insert own" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'dpia-documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "dpia docs update own" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'dpia-documents' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "dpia docs delete own" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'dpia-documents' AND (storage.foldername(name))[1] = auth.uid()::text);