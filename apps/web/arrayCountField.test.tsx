// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NumberField } from './src/components/NumberField';

it.each(['Enter', 'blur'])(
  'preserva as junções enquanto a quantidade é digitada até %s',
  async (confirmation) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const publish = vi.fn();
    function Form() {
      const [count, setCount] = useState(12);
      return (
        <NumberField
          label="Caixas por array"
          value={count}
          min={1}
          max={20}
          step={1}
          commitOnBlur
          onChange={(n) => {
            publish(n);
            setCount(n);
          }}
        />
      );
    }
    try {
      await act(() => root.render(<Form />));
      const input = host.querySelector('input')!;
      input.focus();
      const write = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!;
      for (const digits of ['1', '14']) {
        await act(() => {
          write.call(input, digits);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }
      expect(publish).not.toHaveBeenCalled();
      await act(() => {
        if (confirmation === 'blur') input.blur();
        else
          input.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
          );
      });
      expect(publish.mock.calls).toEqual([[14]]);
    } finally {
      await act(() => root.unmount());
      host.remove();
      vi.unstubAllGlobals();
    }
  },
);
