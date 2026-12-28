-- DoctorCare Migration 0002: Settings & Doctor/Chamber Profile extensions

ALTER TABLE doctor_profile ADD COLUMN designation TEXT;
ALTER TABLE doctor_profile ADD COLUMN profile_photo TEXT;
ALTER TABLE chamber_profile ADD COLUMN alt_phone TEXT;
