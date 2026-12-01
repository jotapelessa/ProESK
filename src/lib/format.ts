export const fmtBRL = (v: number): string => {
  const sign = v < 0 ? '-' : '';
  return `${sign}R$ ${Math.round(Math.abs(v)).toLocaleString('pt-BR')}`;
};

export const fmtNum = (v: number, d = 0): string =>
  v.toLocaleString('pt-BR', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

export const fmtDec = (v: number): string =>
  v.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
