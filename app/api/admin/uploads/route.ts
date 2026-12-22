import { NextResponse } from "next/server";
import { isSameOriginRequest, requestBodyExceeds } from "@/lib/request-security";
import { getStaffAccess, getStaffSession } from "@/lib/staff-auth";
import { saveImage, InvalidImageError } from '@/lib/postgres/assets';

const scopes = new Set(["product", "topping", "combo", "promotion", "promotionAd", "promotionMobile", "logo", "about", "avatar", "reward"]);
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    if (requestBodyExceeds(request, 6 * 1024 * 1024)) {
      return NextResponse.json({ error: "Image upload is too large." }, { status: 413 });
    }
    const formData = await request.formData();
    const file = formData.get("file");
    const scope = String(formData.get("scope") || "");
    if (!(file instanceof File) || !scopes.has(scope)) {
      return NextResponse.json({ error: "Invalid image upload." }, { status: 400 });
    }
    const staff = await getStaffSession();
    if (!staff) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    if (scope !== "avatar" && scope !== "reward") {
      const access = await getStaffAccess("manage_catalog");
      if (!access.allowed) return NextResponse.json({ error: "Image uploads require Manager or Owner permission." }, { status: 403 });
    }
    if (scope === "reward" && !["owner", "manager"].includes(staff.role)) return NextResponse.json({ error: "Reward images require Manager or Owner permission." }, { status: 403 });
    const extension = extensions[file.type];
    if (!extension || file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Use a JPG, PNG, or WebP image up to 5 MB." }, { status: 400 });
    }

    const url = await saveImage(Buffer.from(await file.arrayBuffer()), file.type);
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidImageError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("Unable to upload admin image:", error);
    return NextResponse.json({ error: "Unable to upload image." }, { status: 500 });
  }
}
