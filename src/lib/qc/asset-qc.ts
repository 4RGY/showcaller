import type { QcCheckResult } from "@/lib/types";

export interface AssetQcInput {
  width: number | null;
  height: number | null;
  sizeBytes: number;
  mimeType: string;
  durationSec?: number | null;
  targetRatio: "4:5" | "1:1" | "9:16" | "16:9";
  targetPlatform: "instagram" | "threads" | "tiktok" | "whatsapp";
}

const RATIO_MAP: Record<AssetQcInput["targetRatio"], number> = {
  "4:5": 4 / 5,
  "1:1": 1,
  "9:16": 9 / 16,
  "16:9": 16 / 9,
};

export function checkAssetSpecs(input: AssetQcInput): QcCheckResult {
  const issues: string[] = [];

  if (input.targetPlatform === "instagram" && input.mimeType === "image/png") {
    issues.push("Instagram Live API mewajibkan gambar berformat JPEG (image/jpeg), bukan PNG.");
  }

  if (input.targetPlatform === "instagram" && input.sizeBytes > 8 * 1024 * 1024) {
    issues.push("Ukuran file melebihi batas maksimal 8 MB untuk publish Instagram.");
  }

  if (!input.width || !input.height) {
    issues.push("Dimensi lebar dan tinggi media tidak terbaca.");
  } else {
    if (input.width < 720) {
      issues.push(`Resolusi lebar ${input.width}px terlalu kecil (minimal 720px).`);
    }

    const expectedRatio = RATIO_MAP[input.targetRatio];
    const actualRatio = input.width / input.height;
    const diff = Math.abs(actualRatio - expectedRatio);
    if (diff > 0.04) {
      issues.push(
        `Rasio gambar ${input.width}x${input.height} (${actualRatio.toFixed(2)}) tidak sesuai target ${input.targetRatio} (${expectedRatio.toFixed(2)}).`
      );
    }
  }

  if (input.mimeType.startsWith("video/") && input.durationSec !== undefined && input.durationSec !== null) {
    if (input.durationSec > 90) {
      issues.push(`Durasi video ${input.durationSec} detik melebihi batas 90 detik.`);
    }
  }

  return {
    passed: issues.length === 0,
    issues,
    checkedAt: new Date().toISOString(),
  };
}
