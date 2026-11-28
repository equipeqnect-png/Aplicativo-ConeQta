/**
 * Normalizes a Brazilian phone/WhatsApp number for wa.me links and storage
 * by ensuring it starts with Brazil's country code (55).
 */
export function formatWhatsappWith55(raw?: string | null): string {
  let digits = String(raw || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}
