-- Shops created by the original seed (before the isDemo flag existed) are sample shops.
-- Their owners have the seed's phone numbers: the two test vendors and +96279200xxxx.
UPDATE "Vendor" SET "isDemo" = true
WHERE "userId" IN (
  SELECT "id" FROM "User"
  WHERE "phone" IN ('+962791000001', '+962791000002') OR "phone" LIKE '+96279200%'
);
