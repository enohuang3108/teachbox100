/** 只留看得到的字來比對：全形半形、大小寫、空白、標點、表情符號、零寬字元都不算差別。加減乘除要留著 */
export const squeeze = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{So}\p{Sk}\p{C}\p{Default_Ignorable_Code_Point}]/gu, "");

/** 要給很多人看、也會印在管理者終端機上的文字：控制字元與左右翻轉這類看不見的字拿掉 */
export const printable = (text: string) => text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").replace(/\p{C}/gu, "").trim();
