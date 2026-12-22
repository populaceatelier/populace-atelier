import { cookies } from "next/headers";
import { createHash } from "crypto";

export const adminToken = () => (process.env.ADMIN_KEY ? createHash("sha256").update("pa:" + process.env.ADMIN_KEY).digest("hex") : "");
export const isAdmin = async () => { const t = adminToken(); return !!t && (await cookies()).get("pa_admin")?.value === t; };
