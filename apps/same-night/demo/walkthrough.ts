import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  appId: 'same-night',
  title: 'Same Night — Hybrid Party Across Time Zones',
  scenes: [
    {
      id: 'step-1',
      say: ['One global holiday party usually means Sydney celebrates at dinner while Toronto gets a two a.m. invite.'],
      run: async (h) => {
        await h.goto('/');
      },
    },
    {
      id: 'step-2',
      say: ['Same Night maps every office across the live astronomical day and night terminator.'],
      run: async (h) => {
      },
    },
    {
      id: 'step-3',
      say: ['Warm lit windows show hubs inside their local evening window; dim windows are outside.'],
      run: async (h) => {
      },
    },
    {
      id: 'step-4',
      say: ['Jumping to the gold bracket sweeps the terminator to the UTC slot with the lowest weighted staff pain.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('button', { name: /Best slot/ }));
      },
    },
    {
      id: 'step-5',
      say: ['Switching to the Fit lens shows exact minutes outside each hub’s evening window.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Fit \/ pain/ }));
      },
    },
    {
      id: 'step-6',
      say: ['The Delivery lens flags remote parcels that are already past their local business-day cut-off.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Delivery/ }));
      },
    },
    {
      id: 'step-7',
      say: ['View-as switches cleanly between the global organiser and a local office host.'],
      run: async (h) => {
        const page = h.page;
        await h.click(page.getByRole('radio', { name: 'Office host' }));
      },
    },
    {
      id: 'step-8',
      say: ['Meridian plots the full twenty-four-hour pain curve and recommends an eight-hour repeat session when no single slot fits everyone.'],
      run: async (h) => {
        await h.goto('/meridian');
      },
    },
    {
      id: 'step-9',
      say: ['Parcel run caps remote stipends and scales over-budget totals proportionally with largest-remainder cent allocation.'],
      run: async (h) => {
        await h.goto('/parcel-run');
      },
    },
    {
      id: 'step-10',
      say: ['Every hub gets a host, a local run order, and remote deliveries ordered before their holiday-adjusted cut-off.'],
      run: async (h) => {
      },
    },
  ],
};
