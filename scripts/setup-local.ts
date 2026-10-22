import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
if (existsSync(".env"))
  throw new Error(".env already exists; refusing to overwrite.");
const secret = randomBytes(48).toString("base64url");
writeFileSync(
  ".env",
  `DATABASE_URL="mysql://root@127.0.0.1:3306/condo_verse_new"\nAUTH_SECRET="${secret}"\nNEXTAUTH_SECRET="${secret}"\nNEXTAUTH_URL="http://localhost:3000"\nNEXT_PUBLIC_APP_URL="http://localhost:3000"\nSEED_ADMIN_EMAIL="admin@condoverse.local"\nSEED_ADMIN_PASSWORD="${randomBytes(18).toString("base64url")}"\nSEED_USER_EMAIL="resident@condoverse.local"\nSEED_USER_PASSWORD="${randomBytes(18).toString("base64url")}"\n`,
);
console.log(
  "Created local environment with random development credentials. Read .env locally to sign in.",
);
