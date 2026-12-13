import { proxyOrganizations, segment } from "@/app/features/organizations/server/organizationsProxy";

type Context = { params: Promise<{ organizationId: string }> };

export async function GET(request: Request, { params }: Context) {
  const { organizationId } = await params;
  return proxyOrganizations(request, "/" + segment(organizationId) + "/widget/embed", "GET");
}
