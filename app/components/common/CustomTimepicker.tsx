import {useEffect, useMemo, useRef, useState} from 'react';
import { CustomTimepickerProps } from './types';
import { CallbackEvent } from '@shopify/polaris-types';

const HOURS = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const MINUTES = Array.from({length: 60}, (_, i) => i.toString().padStart(2, '0'));
const PERIODS = ['AM','PM'];

function parseTime(value?: string) {
  if (!value) return {hour: '09', minute: '00', period: 'AM'};
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;

  // eslint-disable-next-line prefer-const
  let [, h, m, p] = match;
  h = h.padStart(2, '0');
  const period = (p ?? 'AM').toUpperCase() === 'PM' ? 'PM' : 'AM';
  if (!HOURS.includes(h)) return null;
  if (!MINUTES.includes(m)) return null;

  return {hour: h, minute: m, period};
}

function formatTime(hour: string, minute: string, period: string) {
  return `${hour}:${minute} ${period}`;
}

export default function CustomTimepicker({
  label,
  value,
  onChange,
  placeholder = 'HH:MM AM',
  id = 'time-field',
}: CustomTimepickerProps) {
  const initialParsed = useMemo(() => parseTime(value) ?? {hour: '09', minute: '00', period: 'AM'}, []);
  const [hour, setHour] = useState(initialParsed.hour);
  const [minute, setMinute] = useState(initialParsed.minute);
  const [period, setPeriod] = useState(initialParsed.period);

  // rawInput is what the user sees / types
  const [rawInput, setRawInput] = useState(
    value ?? formatTime(initialParsed.hour, initialParsed.minute, initialParsed.period),
  );

  const columnsContainerRef = useRef<HTMLDivElement | null>(null);
  const textFieldRef = useRef<any>(null);
  const popoverId = `${id}-popover`;

  // Keep internal state in sync if parent changes value
  useEffect(() => {
    if (value === undefined) return;
    const parsed = parseTime(value);
    if (!parsed) return; // ignore invalid external values
    setHour(parsed.hour);
    setMinute(parsed.minute);
    setPeriod(parsed.period);
    setRawInput(formatTime(parsed.hour, parsed.minute, parsed.period));
  }, [value]);

  const commitTime = (h: string, m: string, p: string) => {
    const formatted = formatTime(h, m, p);
    setRawInput(formatted);
    onChange?.(formatted);
  };

  // 1) Manual typing in the text field: only commit when valid, otherwise just track raw input
  useEffect(() => {
    const el = textFieldRef.current;
    if (!el) return;

    const handleInput = (event: CallbackEvent<"s-text-field">) => {
      const v = (event.target as HTMLInputElement)?.value ?? '';
      setRawInput(v);

      const parsed = parseTime(v);
      if (parsed) {
        setHour(parsed.hour);
        setMinute(parsed.minute);
        setPeriod(parsed.period);
        commitTime(parsed.hour, parsed.minute, parsed.period);
      }
      // If parsed is null, user is mid-typing or invalid; we keep rawInput but don't change time state
    };

    const handleBlur = () => {
      // On blur, if current rawInput is invalid, snap back to last valid time
      const parsed = parseTime(rawInput);
      if (!parsed) {
        setRawInput(formatTime(hour, minute, period));
      }
    };

    el.addEventListener('input', handleInput);
    el.addEventListener('blur', handleBlur);

    return () => {
      el.removeEventListener('input', handleInput);
      el.removeEventListener('blur', handleBlur);
    };
  }, [hour, minute, period, rawInput, onChange]);

  // 2) Handle clicks in hour / minute / period columns
  useEffect(() => {
    const container = columnsContainerRef.current;
    if (!container) return;

    const handleClick = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const button = target.closest('button[data-role]') as HTMLButtonElement | null;
      if (!button) return;

      const role = button.getAttribute('data-role');    // 'hour' | 'minute' | 'period'
      const valueAttr = button.getAttribute('data-value');
      if (!role || !valueAttr) return;

      if (role === 'hour') {
        setHour(valueAttr);
        commitTime(valueAttr, minute, period);
      } else if (role === 'minute') {
        setMinute(valueAttr);
        commitTime(hour, valueAttr, period);
      } else if (role === 'period') {
        setPeriod(valueAttr);
        commitTime(hour, minute, valueAttr);
      }
    };

    container.addEventListener('click', handleClick);
    return () => {
      container.removeEventListener('click', handleClick);
    };
  }, [hour, minute, period, onChange]);

  return (
    <s-box>
      <s-stack>
        <text style={{ marginBottom: '4px' }}>{label}</text>
        {/* Clicking this field toggles the time popover; field is editable but validated */}
        <s-clickable
          command="--toggle"
          commandFor={popoverId}
          padding="none"
        >
          <s-text-field
            ref={textFieldRef}
            id={id}
            labelAccessibilityVisibility="visible"
            placeholder={placeholder}
            value={rawInput}
            icon="clock"
          />
        </s-clickable>
      </s-stack>

      <s-popover id={popoverId}>
        <s-box padding="base">
          <s-grid
            ref={columnsContainerRef as any}
            gridTemplateColumns="repeat(3, minmax(0, 1fr))"
            gap="small"
          >
            {/* Hours column */}
            <s-stack direction="block" gap="small-100" alignItems="center">
              <text style={{ fontSize: '0.9rem', fontWeight: '600' }}>Hour</text>
              <div className="time-col-scroll">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    data-role="hour"
                    data-value={h}
                    className={`time-col-button ${hour === h ? 'active' : ''}`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </s-stack>

            {/* Minutes column */}
            <s-stack direction="block" gap="small-100" alignItems="center">
              <text style={{ fontSize: '0.9rem', fontWeight: '600' }}>Minutes</text>
              <div className="time-col-scroll">
                {MINUTES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-role="minute"
                    data-value={m}
                    className={`time-col-button ${minute === m ? 'active' : ''}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </s-stack>

            {/* Period column */}
            <s-stack direction="block" gap="small-100" alignItems="center">
              <text style={{ fontSize: '0.9rem', fontWeight: '600' }}>Period</text>
              <div className="time-col-scroll">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    data-role="period"
                    data-value={p}
                    className={`time-col-button ${period === p ? 'active' : ''}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </s-stack>
          </s-grid>
        </s-box>

        <style>
          {`
            .time-col-scroll {
              max-height: 200px;
              overflow-y: auto;   /* vertical scroll */
              overflow-x: hidden; /* prevent horizontal scroll */
              width: 100%;
            }

            .time-col-button {
              display: flex;
              align-items: center;
              justify-content: center;
              border: none;
              background: transparent;
              padding: 4px 6px;
              border-radius: 0.25rem;
              font: inherit;
              color: inherit;
              text-align: left;
              width: 100%;
              white-space: nowrap;  /* keep labels on one line */
            }

            .time-col-button:hover {
              cursor: pointer;
              background: #F3F3F3;
            }

            .time-col-button.active {
              background: rgba(48, 48, 48, 1);
              color: white;
              font-weight: 600;
            }
          `}
        </style>
      </s-popover>
    </s-box>
  );
}