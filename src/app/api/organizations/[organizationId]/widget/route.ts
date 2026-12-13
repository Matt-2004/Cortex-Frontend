import {
  proxyOrganizations,
  segment,
} from "@/app/features/organizations/server/organizationsProxy";

type Context = { params: Promise<{ organizationId: string }> };

const widgetPath = async ({ params }: Context) =>
  `/${segment((await params).organizationId)}/widget`;

export async function GET(request: Request, context: Context) {
  return proxyOrganizations(request, await widgetPath(context), "GET");
}

export async function POST(request: Request, context: Context) {
  return proxyOrganizations(request, await widgetPath(context), "POST");
}

export async function PUT(request: Request, context: Context) {
  return proxyOrganizations(request, await widgetPath(context), "PUT");
}
