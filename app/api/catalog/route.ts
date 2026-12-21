import { library } from "../../storage";
export async function GET() {
  return Response.json(await library(), {
    headers: { "Cache-Control": "no-store" },
  });
}
