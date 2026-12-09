import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import App from '../App';

describe('MANDISETU Frontend & Accessibility', () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/markets/prices')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              dataMode: 'live',
              isLive: true,
              liveStatus: 'LIVE_CONNECTED',
              sourceLabel: 'AGMARKNET Official Open Data API (data.gov.in)',
              lastUpdated: '2026-12-08T10:00:00Z',
              records: [
                {
                  id: 1,
                  commodity: 'Onion',
                  market: 'Lasalgaon APMC',
                  state: 'Maharashtra',
                  district: 'Nashik',
                  variety: 'Red',
                  grade: 'A',
                  min_price: 2150,
                  max_price: 2780,
                  modal_price: 2520,
                  unit: 'Quintal',
                  currency: 'INR',
                  source: 'AGMARKNET (data.gov.in)',
                  data_mode: 'live',
                  price_date: '2026-12-08',
                  last_updated: '2026-12-08T10:00:00Z'
                }
              ]
            })
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    }) as unknown as typeof fetch;
  });

  it('renders Landing Page with hero, market preview, and zero axe accessibility violations', async () => {
    const { container } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Your Produce\. Your Market\. Your Better Opportunity\./i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Lasalgaon APMC/i)).toBeInTheDocument();
    expect(screen.getByText('LIVE CONNECTED')).toBeInTheDocument();
    expect(screen.getByText(/Last Updated:/i)).toBeInTheDocument();

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it('switches language to Marathi and Hindi cleanly', async () => {
    render(<App />);
    const langSelect = screen.getByLabelText(/Language/i);
    fireEvent.change(langSelect, { target: { value: 'mr' } });

    await waitFor(() => {
      expect(screen.getByText(/तुमचे पीक\. तुमची बाजारपेठ\. तुमची उत्तम संधी\./i)).toBeInTheDocument();
    });

    fireEvent.change(langSelect, { target: { value: 'hi' } });
    await waitFor(() => {
      expect(screen.getByText(/आपकी उपज। आपका बाजार। आपका बेहतर अवसर।/i)).toBeInTheDocument();
    });
  });
});
