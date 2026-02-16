import { describe, it, expect, vi, afterEach } from 'vitest';

describe('output helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ok() writes JSON with ok:true to stdout', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const { ok } = await import('../../src/output.js');

    ok({ name: 'test' });

    expect(spy).toHaveBeenCalledWith(
      JSON.stringify({ ok: true, data: { name: 'test' } }),
    );
  });

  it('fail() writes JSON with ok:false to stderr and exits', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => {}) as any);
    const { fail } = await import('../../src/output.js');

    fail('something broke');

    expect(spy).toHaveBeenCalledWith(
      JSON.stringify({ ok: false, error: 'something broke' }),
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
