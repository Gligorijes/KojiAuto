"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { errorState, successState, type ActionState } from "@/lib/action-state";
import { appUrl, queueEmail } from "@/lib/email";
import { fieldErrorsFromZod, formNumber, formText, snapshotFormValues } from "@/lib/forms";
import { prisma } from "@/lib/prisma";
import { reviewExtraSchema, reviewInputSchema } from "@/lib/validation";

const REVIEW_FIELDS = [
  "author",
  "reliability",
  "runningCosts",
  "comfort",
  "performance",
  "partsAvailability",
  "text",
  "mileage",
  "monthsOwned",
  "email",
  "repairDescription",
  "repairCostEur",
] as const;

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

const PHOTO_FORMATS: Record<string, { extension: string; matches: (bytes: Buffer) => boolean }> = {
  "image/jpeg": {
    extension: "jpg",
    matches: (bytes) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  "image/png": {
    extension: "png",
    matches: (bytes) =>
      bytes.length > 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  "image/webp": {
    extension: "webp",
    matches: (bytes) =>
      bytes.length > 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP",
  },
};

export async function submitReviewAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const variantId = formText(formData, "variantId");
  const values = snapshotFormValues(formData, REVIEW_FIELDS);

  if (!variantId) {
    return errorState("Automobil nije prepoznat. Osvežite stranicu i pokušajte ponovo.", { values });
  }

  const parsed = reviewInputSchema.safeParse({
    author: formText(formData, "author"),
    reliability: formNumber(formData, "reliability"),
    runningCosts: formNumber(formData, "runningCosts"),
    comfort: formNumber(formData, "comfort"),
    performance: formNumber(formData, "performance"),
    partsAvailability: formNumber(formData, "partsAvailability"),
    text: formText(formData, "text"),
    mileage: formNumber(formData, "mileage"),
    monthsOwned: formNumber(formData, "monthsOwned"),
    approved: false,
    isDemo: false,
  });

  const emailRaw = formText(formData, "email");
  const repairDescription = formText(formData, "repairDescription");
  const repairCostRaw = formText(formData, "repairCostEur");
  const extraParsed = reviewExtraSchema.safeParse({
    ...(emailRaw ? { email: emailRaw } : {}),
    ...(repairDescription ? { repairDescription } : {}),
    ...(repairCostRaw ? { repairCostEur: formNumber(formData, "repairCostEur") } : {}),
  });

  if (!parsed.success || !extraParsed.success) {
    const fieldErrors: Record<string, string> = {};
    if (!parsed.success) Object.assign(fieldErrors, fieldErrorsFromZod(parsed.error));
    if (!extraParsed.success) Object.assign(fieldErrors, fieldErrorsFromZod(extraParsed.error));
    return errorState("Proverite polja označena crvenom bojom.", { fieldErrors, values });
  }

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    select: { id: true },
  });
  if (!variant) {
    return errorState("Automobil više ne postoji u bazi.", { values });
  }

  // Optional photo upload (JPEG, PNG or WebP up to 3 MB, validated by magic bytes).
  let photoPath: string | null = null;
  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > MAX_PHOTO_BYTES) {
      return errorState("Fotografija je prevelika (najviše 3 MB).", {
        fieldErrors: { photo: "Fotografija može imati najviše 3 MB." },
        values,
      });
    }
    const format = PHOTO_FORMATS[photo.type];
    if (!format) {
      return errorState("Fotografija mora biti JPEG, PNG ili WebP.", {
        fieldErrors: { photo: "Dozvoljeni formati su JPEG, PNG i WebP." },
        values,
      });
    }
    let bytes: Buffer;
    try {
      bytes = Buffer.from(await photo.arrayBuffer());
    } catch {
      return errorState("Fotografiju nije moguće pročitati.", {
        fieldErrors: { photo: "Fotografiju nije moguće pročitati." },
        values,
      });
    }
    if (bytes.length > MAX_PHOTO_BYTES || !format.matches(bytes)) {
      return errorState("Fotografija nije ispravan JPEG, PNG ili WebP fajl.", {
        fieldErrors: { photo: "Sadržaj fajla ne odgovara dozvoljenom formatu slike." },
        values,
      });
    }
    try {
      const dir = path.join(process.cwd(), "public", "uploads", "reviews");
      await mkdir(dir, { recursive: true });
      const filename = `${randomUUID()}.${format.extension}`;
      await writeFile(path.join(dir, filename), bytes);
      photoPath = `/uploads/reviews/${filename}`;
    } catch (error) {
      console.error("Čuvanje fotografije osvrta nije uspelo:", error);
      return errorState("Fotografiju trenutno nije moguće sačuvati. Pokušajte ponovo bez fotografije.", {
        values,
      });
    }
  }

  const email = extraParsed.data.email?.trim().toLowerCase() ?? null;
  const verificationToken = email ? randomBytes(24).toString("hex") : null;

  // Reviews are always stored as real, unapproved user content and wait for moderation.
  await prisma.review.create({
    data: {
      variantId: variant.id,
      author: parsed.data.author,
      reliability: parsed.data.reliability,
      runningCosts: parsed.data.runningCosts,
      comfort: parsed.data.comfort,
      performance: parsed.data.performance,
      partsAvailability: parsed.data.partsAvailability,
      text: parsed.data.text,
      mileage: parsed.data.mileage,
      monthsOwned: parsed.data.monthsOwned,
      approved: false,
      isDemo: false,
      email,
      verifiedOwner: false,
      verificationToken,
      repairDescription: extraParsed.data.repairDescription ?? null,
      repairCostEur: extraParsed.data.repairCostEur ?? null,
      photoPath,
    },
  });

  if (email && verificationToken) {
    await queueEmail({
      to: email,
      kind: "review_verification",
      subject: "KojiAuto: potvrdite email za osvrt",
      text: [
        "Zdravo,",
        "",
        "Hvala što ste poslali osvrt na KojiAuto. Da bismo označili osvrt kao „verifikovan vlasnik“, potvrdite svoju email adresu:",
        `${appUrl()}/osvrti/verifikacija/${verificationToken}`,
        "",
        "Email adresa se ne prikazuje javno. Osvrt se objavljuje tek nakon odobrenja administratora.",
        "",
        "Ako niste vi poslali osvrt, ignorišite ovaj email.",
        "KojiAuto — vodič za polovne automobile",
      ].join("\n"),
    });
  }

  revalidatePath("/", "layout");

  return successState(
    email
      ? "Hvala! Osvrt je poslat na moderaciju. Na vaš email smo poslali link za verifikaciju vlasništva — osvrt će biti objavljen nakon odobrenja administratora."
      : "Hvala! Vaš osvrt je poslat na moderaciju. Biće objavljen nakon što ga administrator odobri.",
  );
}
