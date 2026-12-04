-- New enum values must be committed before they can be used as a column default,
-- so this runs in its own migration ahead of the one that uses it.
ALTER TYPE "UserRole" ADD VALUE 'STUDENT';
