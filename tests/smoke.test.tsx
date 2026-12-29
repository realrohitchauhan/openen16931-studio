import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('OpenEN16931 Studio baseline shell', () => {
  it('renders application title, local-only badge, and beta disclaimer', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /OpenEN16931 Studio/i })).toBeInTheDocument();
    expect(screen.getByText(/Browser-Local Only/i)).toBeInTheDocument();
    expect(screen.getByText(/Client-side beta pre-check utility/i)).toBeInTheDocument();
  });
});
