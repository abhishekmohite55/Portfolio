// The 7 days (Sunday first) of the week that holds d, for the phone calendar in Contact.
export const weekOf = (d: Date): Date[] =>
  Array.from({ length: 7 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + i));
