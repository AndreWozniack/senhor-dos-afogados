import { createHash } from "node:crypto";

export const id = key => createHash("sha256").update(key.normalize("NFC")).digest("hex").slice(0, 16);
