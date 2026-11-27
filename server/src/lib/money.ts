/** Money is stored as integer fils (1 JOD = 1000 fils). */
export const toFils = (jod: number) => Math.round(jod * 1000);
export const toJod = (fils: number) => fils / 1000;
export const formatJod = (fils: number) => `${(fils / 1000).toFixed(3)} JOD`;
