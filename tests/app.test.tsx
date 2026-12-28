import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../src/App.tsx'

describe('OpenEN16931 Studio bootstrap shell', () => {
  it('renders the brand heading, local privacy badge, and pre-check disclaimer', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /browser-local en 16931 validator, viewer, and exporter/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/runs locally in browser/i)
    expect(screen.getByRole('note')).toHaveTextContent(/pre-check utility \(beta\)/i)
  })

  it('lists all phased delivery pipeline tickets from T0 to Q2', () => {
    render(<App />)

    const expectedIds = ['T0', 'C1', 'C2', 'C3', 'C4', 'U1', 'U2', 'U3', 'U4', 'Q1', 'Q2']
    for (const id of expectedIds) {
      expect(screen.getByText(id)).toBeInTheDocument()
    }
    expect(screen.getByText('1 / 11 ready')).toBeInTheDocument()
  })
})
