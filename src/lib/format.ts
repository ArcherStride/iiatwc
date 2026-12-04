// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
export function formatNumber(num: number): string {
  if (num >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (num >= 10000) return `${(num / 10000).toFixed(2)}万`
  return num.toFixed(0)
}

export function formatTurnover(num: number): string {
  if (num >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (num >= 10000) return `${(num / 10000).toFixed(2)}万`
  return num.toFixed(0)
}

export function formatVolume(num: number): string {
  return formatNumber(num)
}
