-- Run in the development Supabase SQL editor as the database owner.
-- NestJS uses a trusted server-side database connection.
BEGIN;
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Client" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Building" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."RoofSection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."HvacUnit" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."User", public."Session", public."Client", public."Building", public."RoofSection", public."HvacUnit" FROM anon, authenticated;
COMMIT;
