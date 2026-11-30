import { handleSubmitKyc } from "@/server/intake";
import { getServices } from "@/server/services";

// Step 2 of the application form: NIN, BVN, NIN document and consent.
export async function POST(request: Request, ctx: RouteContext<"/api/applications/[id]/kyc">) {
  const { id } = await ctx.params;
  return handleSubmitKyc(request, id, getServices().intake);
}
