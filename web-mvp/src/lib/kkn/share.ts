export function lineShareUrl(text: string): string {
  return `https://line.me/R/msg/text/?${encodeURIComponent(text)}`;
}

export async function shareNight(title: string, text: string): Promise<"shared" | "copied" | "line"> {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      /* user cancelled or share unsupported in this browser */
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return "copied";
    } catch {
      /* fall through to LINE */
    }
  }
  const { openExternalUrl } = await import("./native");
  await openExternalUrl(lineShareUrl(text));
  return "line";
}

export function inviteText(input: {
  venueName: string;
  when: string;
  tableName?: string | null;
  guests?: number | null;
  reference?: string | null;
}): string {
  return [
    "ไปด้วยกันไหม คืนนี้จองผ่าน Khon Kaen Night",
    `ร้าน: ${input.venueName}`,
    input.when ? `เวลา: ${input.when}` : "",
    input.tableName ? `โต๊ะ: ${input.tableName}` : "",
    input.guests ? `จำนวน: ${input.guests} คน` : "",
    input.reference ? `รหัสจอง: ${input.reference}` : "",
    "เปิดแอปแล้วดูโต๊ะว่างก่อนออกจากบ้าน",
  ]
    .filter(Boolean)
    .join("\n");
}
