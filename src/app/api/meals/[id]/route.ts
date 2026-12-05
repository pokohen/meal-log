import { sql } from "@/lib/db";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/meals/[id]">) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "잘못된 id" }, { status: 400 });
  await sql`delete from meals where id = ${id}`;
  return new Response(null, { status: 204 });
}
