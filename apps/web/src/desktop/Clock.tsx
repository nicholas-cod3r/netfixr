import { useEffect, useState } from 'react'

/** The real time. The simulation itself knows nothing about it. */
export const Clock = () => {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <time className="clock" dateTime={now.toISOString()}>
      <span>{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
      <span>{now.toLocaleDateString('en-GB')}</span>
    </time>
  )
}
