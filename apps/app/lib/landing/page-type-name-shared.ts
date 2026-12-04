// Client-safe: the page editor and the change-type dialog use it.
/**
 * "Untitled {type}" takes the name lower-cased in English ("Untitled
 * menu"); other languages keep it as the catalog writes it (German nouns
 * keep their capital).
 */
export const typeNameInSentence = (name: string, locale: string): string =>
  locale === "en" ? name.toLowerCase() : name;
