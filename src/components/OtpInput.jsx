import { useEffect, useRef } from 'react'

function OtpInput({ length = 6, onChange, value }) {
  const inputsRef = useRef([])
  const digits = Array.from({ length }, (_, index) => value[index] || '')

  useEffect(() => {
    inputsRef.current[0]?.focus()
  }, [])

  const updateOtp = (nextDigits) => {
    onChange(nextDigits.join('').slice(0, length))
  }

  const handleChange = (index, event) => {
    const digit = event.target.value.replace(/\D/g, '').slice(-1)
    const nextDigits = [...digits]
    nextDigits[index] = digit
    updateOtp(nextDigits)

    // Move forward as soon as a digit is entered for fast one-handed entry.
    if (digit && index < length - 1) {
      inputsRef.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, event) => {
    if (event.key !== 'Backspace') return

    if (digits[index]) {
      const nextDigits = [...digits]
      nextDigits[index] = ''
      updateOtp(nextDigits)
      return
    }

    // If the current box is empty, backspace jumps to the previous box.
    if (index > 0) {
      inputsRef.current[index - 1]?.focus()
    }
  }

  const handlePaste = (event) => {
    event.preventDefault()
    const pastedOtp = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)

    if (!pastedOtp) return

    onChange(pastedOtp)
    inputsRef.current[Math.min(pastedOtp.length, length) - 1]?.focus()
  }

  return (
    <div className="lwa-otp-input-grid" aria-label="OTP code">
      {digits.map((digit, index) => (
        <input
          aria-label={`OTP digit ${index + 1}`}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          inputMode="numeric"
          key={index}
          maxLength={1}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          ref={(element) => {
            inputsRef.current[index] = element
          }}
          type="text"
          value={digit}
        />
      ))}
    </div>
  )
}

export default OtpInput
