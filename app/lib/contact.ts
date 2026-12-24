// How buyers reach a shop: its WhatsApp number or its Instagram name. Kept as
// "+2348012345678" or "@palmgrove", and only ever turned into those two links.

const NUMBER = /^\+[1-9]\d{7,14}$/;
const NAME = /^@(?!.*\.\.)[a-z\d_][a-z\d._]{0,28}[a-z\d_]$|^@[a-z\d_]$/;

/** Tidies what was typed. Gives back something `contactLink` can't use if it isn't either. */
export function readContact(typed: string) {
  const t = typed.trim();
  const link = /^(?:https?:\/\/)?(?:www\.)?(wa\.me|instagram\.com)\/\+?([\w.]+)\/?(?:\?.*)?$/i.exec(t);
  if (link) return link[1].toLowerCase() === "wa.me" ? `+${link[2]}` : `@${link[2].toLowerCase()}`;
  if (/^\+?[\d\s().-]+$/.test(t)) return t.replace(/[\s().-]/g, "").replace(/^00/, "+");
  return t && `@${t.replace(/^@/, "").toLowerCase()}`;
}

export function contactProblem(contact: string) {
  if (!contact || contactLink(contact)) return "";
  return /^\+?\d/.test(contact)
    ? "Start with the country code, like +234 801 234 5678."
    : "Use a WhatsApp number or an Instagram name.";
}

export function contactLink(contact: string) {
  if (NUMBER.test(contact)) return { href: `https://wa.me/${contact.slice(1)}`, on: "WhatsApp" };
  if (NAME.test(contact)) return { href: `https://www.instagram.com/${contact.slice(1)}/`, on: "Instagram" };
  return null;
}
