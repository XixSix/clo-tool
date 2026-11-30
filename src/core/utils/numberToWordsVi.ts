const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

const readInteger = (n: number): string => {
  if (n === 10) return 'mười'
  if (n >= 0 && n <= 9) return DIGITS[n]
  return String(n)
}

const readDecimalPart = (partStr: string): string => {
  if (partStr.length === 1) {
    const d = parseInt(partStr, 10)
    return DIGITS[d]
  }

  if (partStr.length === 2) {
    const tens = parseInt(partStr[0], 10)
    const units = parseInt(partStr[1], 10)

    if (tens === 0) {
      return `không ${DIGITS[units]}`
    }
    if (tens === 1) {
      if (units === 0) return 'mười'
      if (units === 5) return 'mười lăm'
      return `mười ${DIGITS[units]}`
    }
    let unitWord = DIGITS[units]
    if (units === 1) unitWord = 'mốt'
    else if (units === 4) unitWord = 'tư'
    else if (units === 5) unitWord = 'lăm'

    if (units === 0) {
      return `${DIGITS[tens]} mươi`
    }
    return `${DIGITS[tens]} mươi ${unitWord}`
  }

  return partStr
    .split('')
    .map((ch) => DIGITS[parseInt(ch, 10)] ?? ch)
    .join(' ')
}

const capitalizeFirst = (str: string): string => {
  if (!str) return ''
  return str.charAt(0).toUpperCase() + str.slice(1)
}

/** Đọc điểm thành chữ (6.7 → "Sáu phẩy bảy"); `keepZeroDecimal` giữ "phẩy không" khi điểm tròn. */
export const numberToWordsVi = (score: number, decimals = 1, keepZeroDecimal = true): string => {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return ''
  }

  const fixedStr = score.toFixed(decimals)
  const [intPartStr, decPartStr] = fixedStr.split('.')

  const intVal = parseInt(intPartStr, 10)
  const intWords = readInteger(intVal)

  if (!decPartStr || (parseInt(decPartStr, 10) === 0 && !keepZeroDecimal)) {
    return capitalizeFirst(intWords)
  }

  const decWords = readDecimalPart(decPartStr)
  const result = `${intWords} phẩy ${decWords}`
  return capitalizeFirst(result)
}
