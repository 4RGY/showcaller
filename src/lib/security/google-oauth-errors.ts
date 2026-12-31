const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Login Google belum aktif di server ini. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di file .env.",
  access_denied: "Autentikasi Google dibatalkan.",
  invalid_state:
    "Sesi otorisasi Google tidak cocok atau sudah kedaluwarsa. Coba ulangi lagi.",
  missing_code: "Kode otorisasi dari Google tidak ditemukan.",
  token_exchange_failed:
    "Gagal memverifikasi otorisasi Google. Periksa Client ID, Secret, dan Redirect URI.",
  email_unverified:
    "Email pada akun Google belum terverifikasi oleh Google.",
  account_revoked:
    "Akses workspace untuk akun ini sedang dicabut atau belum aktif.",
  oauth_failed: "Login lewat Google gagal diproses. Silakan coba lagi.",
};

export function mapGoogleOAuthErrorMessage(
  code: string | null | undefined
): string | null {
  if (!code) return null;
  return GOOGLE_ERROR_MESSAGES[code] ?? GOOGLE_ERROR_MESSAGES.oauth_failed;
}
