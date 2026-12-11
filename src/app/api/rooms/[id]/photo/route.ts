import { fail, parseId, publicGuard } from "@/lib/api";
import { getRoomPhoto } from "@/lib/rooms";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_r: Request, ctx: Ctx) {
  try {
    await publicGuard();
    const photo = await getRoomPhoto(parseId((await ctx.params).id));
    if (!photo) return new Response("Photo introuvable", { status: 404 });
    return new Response(new Uint8Array(photo.data), {
      headers: { "Content-Type": photo.mime, "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch (error) {
    return fail(error);
  }
}
