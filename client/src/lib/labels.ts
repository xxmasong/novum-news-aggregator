/** Display name of a category slug. */
export const categoryLabel = (slug?: string | null) => {
  if (!slug || slug === 'top') return 'Top stories';
  return slug.charAt(0).toUpperCase() + slug.slice(1);
};

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
