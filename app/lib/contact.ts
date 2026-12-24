// How buyers reach a shop: its WhatsApp number or its Instagram name. Kept as
// "+2348012345678" or "@palmgrove", and only ever turned into those two links.

const NUMBER = /^\+[1-9]\d{7,14}$/;
const NAME = /^@(?!.*\.\.)[a-z\d_][a-z\d._]{0,28}[a-z\d_]$|^@[a-z\d_]$/;

/** A phone number as "+2348031234567". One written the Nigerian way, 0803 123 4567, gets its country code. */
export function readNumber(typed: string) {
  const plain = typed.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (/^0[789][01]\d{8}$/.test(plain)) return `+234${plain.slice(1)}`;
  return /^234[789][01]\d{8}$/.test(plain) ? `+${plain}` : plain;
}

/** Tidies what was typed. Gives back something `contactLink` can't use if it isn't either. */
export function readContact(typed: string) {
  const t = typed.trim();
  const link = /^(?:https?:\/\/)?(?:www\.)?(wa\.me|instagram\.com)\/\+?([\w.]+)\/?(?:\?.*)?$/i.exec(t);
  if (link) return link[1].toLowerCase() === "wa.me" ? `+${link[2]}` : `@${link[2].toLowerCase()}`;
  if (/^\+?[\d\s().-]+$/.test(t)) return readNumber(t);
  return t && `@${t.replace(/^@/, "").toLowerCase()}`;
}

export function contactProblem(contact: string) {
  if (!contact || contactLink(contact)) return "";
  return /^\+?\d/.test(contact)
    ? "Check that number. From outside Nigeria, start with the country code, like +233."
    : "Use a WhatsApp number or an Instagram name.";
}

/** `words` are written into a WhatsApp message ready to send. Instagram can't take any. */
export function contactLink(contact: string, words?: string) {
  if (NUMBER.test(contact)) {
    return { href: `https://wa.me/${contact.slice(1)}${words ? `?text=${encodeURIComponent(words)}` : ""}`, on: "WhatsApp" };
  }
  if (NAME.test(contact)) return { href: `https://www.instagram.com/${contact.slice(1)}/`, on: "Instagram" };
  return null;
}
