// The name a visitor's downloaded CV gets: the base name plus the day they clicked, dd-mm-yyyy (a file name can't hold "/").
export const cvFileName = (base: string, d: Date) =>
  `${base}_${[d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('-')}-${d.getFullYear()}.pdf`;
