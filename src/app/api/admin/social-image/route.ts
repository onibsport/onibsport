import { NextRequest } from "next/server";
import { renderShareCard, SHARE_CARD_SHAPES, type ShareCardShape } from "@/lib/shareCard";
import { isShareDesign } from "@/lib/shareDesigns";
import { parseFocus } from "@/lib/focus";

/**
 * The editor's share image preview and download: the branded card for any
 * photo and headline, in any design and shape. See lib/shareCard.tsx.
 *
 * GET /api/admin/social-image?image=<photo>&text=<headline or quote>
 *   [&design=classic|breaking|transfer|quote][&shape=portrait|story|square|landscape]
 *   [&by=<speaker>][&source=<outlet>][&focus=x,y][&download=1]
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const shapeParam = params.get("shape");
  const shape: ShareCardShape = SHARE_CARD_SHAPES.includes(shapeParam as ShareCardShape) ? (shapeParam as ShareCardShape) : "portrait";
  const designParam = params.get("design");
  const design = isShareDesign(designParam) ? designParam : "classic";
  const image = await renderShareCard({
    origin: request.nextUrl.origin,
    image: params.get("image"),
    text: params.get("text") ?? "",
    focus: parseFocus(params.get("focus")),
    shape,
    design,
    source: params.get("source"),
    quoteBy: params.get("by"),
  });

  const headers = new Headers(image.headers);
  headers.set("Cache-Control", "private, no-store");
  if (params.get("download")) headers.set("Content-Disposition", `attachment; filename="onibsport-${design}-${shape}.png"`);
  return new Response(image.body, { status: image.status, headers });
}
