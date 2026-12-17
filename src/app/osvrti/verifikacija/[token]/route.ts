import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** One-time email verification link for review authors. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  const failure = NextResponse.redirect(new URL("/verifikacija/neuspeh", request.url));

  if (!token || token.length < 16) return failure;

  const review = await prisma.review.findUnique({
    where: { verificationToken: token },
    select: { id: true, verifiedOwner: true, deletedAt: true },
  });
  if (!review || review.deletedAt) return failure;

  if (!review.verifiedOwner) {
    await prisma.review.update({
      where: { id: review.id },
      data: { verifiedOwner: true, verificationToken: null },
    });
  }

  return NextResponse.redirect(new URL("/verifikacija/uspeh", request.url));
}
