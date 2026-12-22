IRS WEBAPP — CLIENT PORTAL BUILDINGS UPDATE
Source branch: client-portal
Source revision checked: ff821b318591e283f5b35792484af22a27b7c5ad

WHAT TO DO
1. Extract this ZIP at your project root (the folder that contains src/).
2. Allow the six files in the ZIP to replace the files with the same paths.
3. Run the frontend build commands below.

UPDATED FILES
- src/app/client/buildings/page.tsx
- src/app/client/buildings/[buildingId]/page.tsx
- src/client-portal/components/buildings/BuildingCard.tsx
- src/client-portal/components/buildings/SectionsTable.tsx
- src/client-portal/components/buildings/RoofImage.tsx
- src/services/buildings.service.ts

SCOPE
- Buildings list now reads GET /api/v1/buildings.
- Building detail now reads GET /api/v1/buildings/:id.
- Existing backend endpoints already allow the CLIENT role and scope records by the authenticated user's clientId.
- The pages no longer render the hardcoded BUILDINGS mock array.
- Roof plan images are shown as unavailable placeholders because the current Building schema/API does not provide a building image URL.
- Fake leak counts and fake recent-activity entries were removed. The current building detail endpoint does not return those records, so this update does not invent them.
- The service warranty type now allows null, matching the backend Prisma field.

BUILD CHECK
From the frontend project root:
  npm run build

NOTE
This ZIP updates the Buildings frontend module only. It does not alter backend authentication, client archival behavior, or other portal modules. No GitHub files were changed by creating this ZIP.
