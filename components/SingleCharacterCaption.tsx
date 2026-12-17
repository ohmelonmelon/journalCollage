import React, { useRef, useState } from 'react';
import { CharacterCaption, PresetConfig } from '../types';

const positions = {
  'top-left': '左上',
  'top-right': '右上',
  center: '居中',
  'bottom-left': '左下',
  'bottom-right': '右下',
} as const;

const sizes = { small: 0.28, medium: 0.41, large: 0.54 } as const;

const defaults: CharacterCaption = {
  character: '',
  color: '#ffffff',
  position: 'bottom-left',
  size: 'medium',
};

// Keep one Han character, including a possible ideographic variation selector.
function parseCharacter(value: string): string | null {
  const text = value.trim().replace(/[。.]$/u, '').trim();
  if (!text) return '';
  return /^\p{Script=Han}[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]?$/u.test(text) ? text : null;
}

const controlClass = 'h-8 rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-700';

export function SingleCharacterControls({
  caption,
  onChange,
}: {
  caption?: CharacterCaption;
  onChange: (caption: CharacterCaption | undefined) => void;
}) {
  const value = caption ?? defaults;
  const composing = useRef(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  function saveCharacter(text: string) {
    const character = parseCharacter(text);
    setInvalid(character === null);
    setDraft(character === null ? text : null);
    if (character !== null && character !== value.character) {
      onChange(character ? { ...value, character } : undefined);
    }
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-gray-100 bg-white px-4 py-2 text-sm"
         onClick={(event) => event.stopPropagation()}>
      <label className="flex items-center gap-2 font-medium text-gray-700">
        单字句号
        <input
          className={controlClass + ' w-16'}
          placeholder="冷。"
          value={draft ?? value.character}
          autoComplete="off"
          aria-invalid={invalid}
          onChange={(event) => composing.current
            ? setDraft(event.currentTarget.value)
            : saveCharacter(event.currentTarget.value)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={(event) => {
            composing.current = false;
            saveCharacter(event.currentTarget.value);
          }}
          onBlur={() => {
            if (!composing.current) {
              setDraft(null);
              setInvalid(false);
            }
          }}
        />
      </label>

      {caption ? (
        <>
          <label className="flex items-center gap-1.5 text-gray-600">
            颜色
            <input
              type="color"
              className="h-8 w-9 cursor-pointer rounded-md border border-gray-200 bg-white p-0.5"
              value={value.color}
              onChange={(event) => onChange({ ...value, color: event.currentTarget.value })}
            />
          </label>
          <label className="flex items-center gap-1.5 text-gray-600">
            位置
            <select
              className={controlClass}
              value={value.position}
              onChange={(event) => onChange({ ...value, position: event.currentTarget.value as CharacterCaption['position'] })}
            >
              {Object.entries(positions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-gray-600">
            字号
            <select
              className={controlClass}
              value={value.size}
              onChange={(event) => onChange({ ...value, size: event.currentTarget.value as CharacterCaption['size'] })}
            >
              <option value="small">小</option>
              <option value="medium">中</option>
              <option value="large">大</option>
            </select>
          </label>
          <button
            type="button"
            className="rounded-md px-2 py-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            onClick={() => onChange(undefined)}
          >移除贴字</button>
        </>
      ) : !invalid && (
        <span className="text-gray-500">输入一个汉字，自动加「。」</span>
      )}
      {invalid && <span role="status" className="text-red-600">请输入一个汉字</span>}
    </div>
  );
}

export function SingleCharacterOverlay({ caption, preset }: { caption: CharacterCaption; preset: PresetConfig }) {
  const { character, color, position, size } = caption;
  const rgb = Number.parseInt(color.slice(1), 16);
  const brightness = 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);

  return (
    <div
      className="pointer-events-none absolute inset-[8%] z-[1] flex"
      style={{
        alignItems: position.startsWith('top') ? 'flex-start' : position === 'center' ? 'center' : 'flex-end',
        justifyContent: position.endsWith('right') ? 'flex-end' : position === 'center' ? 'center' : 'flex-start',
      }}
    >
      <span
        className="inline-flex items-baseline whitespace-nowrap font-bold leading-none"
        style={{
          color,
          fontSize: `${Math.min(preset.cellWidthMm, preset.cellHeightMm) * sizes[size]}mm`,
          fontFamily: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif',
          textShadow: brightness > 145 ? '0 0.035em 0.09em #000a' : '0 0.02em 0.07em #fffa',
        }}
      >
        {character}<span className="inline-block w-[0.45em]">。</span>
      </span>
    </div>
  );
}
