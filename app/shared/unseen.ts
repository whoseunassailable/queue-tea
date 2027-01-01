// Letters nobody sees, or that turn the ones after them around: with them a
// text says something else than what a person reads. Line breaks and tabs are
// fine, and so is what holds an emoji together.
export const UNSEEN = /(?<!\p{Extended_Pictographic})\ufe0f|(?<![\p{Extended_Pictographic}\ufe0f])\u200d|\u200d(?!\p{Extended_Pictographic})|(?![\ufe0f\u200d\n\t])[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Cc}\u2028\u2029\u2800]/gu
// Spaces that look like one, or like none, and that a shell reads as a letter.
export const ODD_SPACE = /(?! )\p{Zs}/gu
