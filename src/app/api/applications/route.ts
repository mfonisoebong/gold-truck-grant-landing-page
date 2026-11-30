import { handleCreateApplication } from "@/server/intake";
import { getServices } from "@/server/services";

// Step 1 of the application form: personal details, selfie, optional CV.
export async function POST(request: Request) {
  return handleCreateApplication(request, getServices().intake);
}
