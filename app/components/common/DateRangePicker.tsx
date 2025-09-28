import {
  BlockStack,
  Box,
  Button,
  DatePicker,
  Icon,
  InlineGrid,
  InlineStack,
  OptionList,
  Popover,
  Scrollable,
  Select,
  TextField,
  useBreakpoints,
} from "@shopify/polaris";
import React, { FocusEvent, useEffect, useRef, useState } from "react";
import { CalendarIcon, ArrowRightIcon } from "@shopify/polaris-icons";
import { DATE_RANGES } from "app/constants";

export interface DateRange {
  title: string;
  alias: string;
  period: {
    since: Date;
    until: Date;
  };
}

interface InputValues {
  since?: string;
  until?: string;
}

interface DateState {
  month: number;
  year: number;
}

interface DateRangePickerProps {
  activeDateRange: DateRange;
  setActiveDateRange: (value: DateRange | ((prev: DateRange) => DateRange)) => void;
}

export const DateRangePicker = ({ activeDateRange, setActiveDateRange }:DateRangePickerProps ) => {
  const { mdDown, lgUp } = useBreakpoints();
  const shouldShowMultiMonth = lgUp;
  const [popoverActive, setPopoverActive] = useState<boolean>(false);
  const [inputValues, setInputValues] = useState<InputValues>({});
  const [{ month, year }, setDate] = useState<DateState>({
    month: activeDateRange.period.since.getMonth(),
    year: activeDateRange.period.since.getFullYear(),
  });
  const datePickerRef = useRef<HTMLDivElement>(null);
  const VALID_YYYY_MM_DD_DATE_REGEX = /^\d{4}-\d{1,2}-\d{1,2}/;
  function isDate(date: string): boolean {
    return !isNaN(new Date(date).getDate());
  }
  function isValidYearMonthDayDateString(date: string): boolean {
    return VALID_YYYY_MM_DD_DATE_REGEX.test(date) && isDate(date);
  }
  function isValidDate(date: string): boolean {
    return date.length === 10 && isValidYearMonthDayDateString(date);
  }
  function parseYearMonthDayDateString(input: string): Date {
    // Date-only strings (e.g. "1970-01-01") are treated as UTC, not local time
    // when using new Date()
    // We need to split year, month, day to pass into new Date() separately
    // to get a localized Date
    const [year, month, day] = input.split("-");
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  function formatDateToYearMonthDayDateString(date: Date): string {
    const year = String(date.getFullYear());
    let month = String(date.getMonth() + 1);
    let day = String(date.getDate());
    if (month.length < 2) {
      month = String(month).padStart(2, "0");
    }
    if (day.length < 2) {
      day = String(day).padStart(2, "0");
    }
    return [year, month, day].join("-");
  }
  function formatDate(date: Date): string {
    return formatDateToYearMonthDayDateString(date);
  }
  function nodeContainsDescendant(rootNode: Node, descendant: Node): boolean {
    if (rootNode === descendant) {
      return true;
    }
    let parent = descendant.parentNode;
    while (parent != null) {
      if (parent === rootNode) {
        return true;
      }
      parent = parent.parentNode;
    }
    return false;
  }
  function isNodeWithinPopover(node: Node): boolean {
    return datePickerRef?.current
      ? nodeContainsDescendant(datePickerRef.current, node)
      : false;
  }
  function handleStartInputValueChange(value: string): void {
    setInputValues((prevState) => {
      return { ...prevState, since: value };
    });
    if (isValidDate(value)) {
      const newSince = parseYearMonthDayDateString(value);
      setActiveDateRange((prevState) => {
        const newPeriod =
          prevState.period && newSince <= prevState.period.until
            ? { since: newSince, until: prevState.period.until }
            : { since: newSince, until: newSince };
        return {
          ...prevState,
          period: newPeriod,
        };
      });
    }
  }
  function handleEndInputValueChange(value: string): void {
    setInputValues((prevState) => ({ ...prevState, until: value }));
    if (isValidDate(value)) {
      const newUntil = parseYearMonthDayDateString(value);
      setActiveDateRange((prevState) => {
        const newPeriod =
          prevState.period && newUntil >= prevState.period.since
            ? { since: prevState.period.since, until: newUntil }
            : { since: newUntil, until: newUntil };
        return {
          ...prevState,
          period: newPeriod,
        };
      });
    }
  }
  function handleInputBlur({
    relatedTarget,
  }: FocusEvent<HTMLInputElement>): void {
    const isRelatedTargetWithinPopover =
      relatedTarget != null && isNodeWithinPopover(relatedTarget);
    // If focus moves from the TextField to the Popover
    // we don't want to close the popover
    if (isRelatedTargetWithinPopover) {
      return;
    }
    setPopoverActive(false);
  }
  function handleMonthChange(month: number, year: number) {
    setDate({ month, year });
  }
  function handleCalendarChange({
    start,
    end,
  }: {
    start: Date;
    end: Date;
  }): void {
    const newDateRange = DATE_RANGES.find((range) => {
      return (
        range.period.since.valueOf() === start.valueOf() &&
        range.period.until.valueOf() === end.valueOf()
      );
    }) || {
      alias: "custom",
      title: "Custom",
      period: {
        since: start,
        until: end,
      },
    };
    setActiveDateRange(newDateRange);
  }
  function apply() {
    setPopoverActive(false);
  }
  function cancel() {
    setPopoverActive(false);
  }
  useEffect(() => {
    if (activeDateRange) {
      setInputValues({
        since: formatDate(activeDateRange.period.since),
        until: formatDate(activeDateRange.period.until),
      });
      function monthDiff(
        referenceDate: { year: number; month: number },
        newDate: { year: number; month: number },
      ): number {
        return (
          newDate.month -
          referenceDate.month +
          12 * (referenceDate.year - newDate.year)
        );
      }
      const monthDifference = monthDiff(
        { year, month },
        {
          year: activeDateRange.period.until.getFullYear(),
          month: activeDateRange.period.until.getMonth(),
        },
      );
      if (monthDifference > 1 || monthDifference < 0) {
        setDate({
          month: activeDateRange.period.until.getMonth(),
          year: activeDateRange.period.until.getFullYear(),
        });
      }
    }
  }, [activeDateRange, year, month]);
  const buttonValue =
    activeDateRange.title === "Custom"
      ? activeDateRange.period.since.toDateString() +
        " - " +
        activeDateRange.period.until.toDateString()
      : activeDateRange.title;
  return (
    <>
    <Popover
      active={popoverActive}
      autofocusTarget="none"
      preferredAlignment="left"
      preferredPosition="below"
      fluidContent
      sectioned={false}
      fullHeight
      activator={
        <Button
          size="micro"
          icon={CalendarIcon}
          onClick={() => setPopoverActive(!popoverActive)}
        >
          {buttonValue}
        </Button>
      }
      onClose={() => setPopoverActive(false)}
    >
      <Popover.Pane fixed>
        <div ref={datePickerRef}>
          <InlineGrid
            columns={{
              xs: "1fr",
              sm: "1fr",
              md: "max-content max-content",
            }}
            gap="0"
          >
            <Box
              maxWidth={mdDown ? "516px" : "212px"}
              width={mdDown ? "100%" : "212px"}
              padding={{ xs: "500", md: "0" }}
              paddingBlockEnd={{ xs: "100", md: "0" }}
            >
              {mdDown ? (
                <Select
                  label="dateRangeLabel"
                  labelHidden
                  onChange={(value) => {
                    const result = DATE_RANGES.find(
                      ({ title, alias }) => title === value || alias === value,
                    );
                    if (result) setActiveDateRange(result);
                  }}
                  value={activeDateRange?.title || activeDateRange?.alias || ""}
                  options={DATE_RANGES.map(({ alias, title }) => title || alias)}
                />
              ) : (
                <Scrollable style={{ height: "334px" }}>
                  <OptionList
                    options={DATE_RANGES.map((range) => ({
                      value: range.alias,
                      label: range.title,
                    }))}
                    selected={[activeDateRange.alias]}
                    onChange={(value) => {
                      const selectedRange = DATE_RANGES.find(
                        (range) => range.alias === value[0],
                      );
                      if (selectedRange) {
                        setActiveDateRange(selectedRange);
                      }
                    }}
                  />
                </Scrollable>
              )}
            </Box>
            <Box padding={{ xs: "500" }} maxWidth={mdDown ? "320px" : "516px"}>
              <BlockStack gap="400">
                <InlineStack gap="200">
                  <div style={{ flexGrow: 1 }}>
                    <TextField
                      role="combobox"
                      label={"Since"}
                      labelHidden
                      prefix={<Icon source={CalendarIcon} />}
                      value={inputValues.since || ""}
                      onChange={handleStartInputValueChange}
                      onBlur={handleInputBlur}
                      autoComplete="off"
                    />
                  </div>
                  <Icon source={ArrowRightIcon} />
                  <div style={{ flexGrow: 1 }}>
                    <TextField
                      role="combobox"
                      label={"Until"}
                      labelHidden
                      prefix={<Icon source={CalendarIcon} />}
                      value={inputValues.until || ""}
                      onChange={handleEndInputValueChange}
                      onBlur={handleInputBlur}
                      autoComplete="off"
                    />
                  </div>
                </InlineStack>
                <div>
                  <DatePicker
                    month={month}
                    year={year}
                    selected={{
                      start: activeDateRange.period.since,
                      end: activeDateRange.period.until,
                    }}
                    onMonthChange={handleMonthChange}
                    onChange={handleCalendarChange}
                    multiMonth={shouldShowMultiMonth}
                    allowRange
                  />
                </div>
              </BlockStack>
            </Box>
          </InlineGrid>
        </div>
      </Popover.Pane>
      <Popover.Pane fixed>
        <Popover.Section>
          <InlineStack align="end">
            <Button onClick={cancel}>Cancel</Button>
            <Button variant="primary" onClick={apply}>
              Apply
            </Button>
          </InlineStack>
        </Popover.Section>
      </Popover.Pane>
    </Popover>
    <style>
      {`
        .Polaris-Button.Polaris-Button--pressable.Polaris-Button--variantSecondary.Polaris-Button--sizeMicro.Polaris-Button--textAlignCenter.Polaris-Button--iconWithText {
          padding-inline: 14px !important;
          padding-block: 7.5px !important;
          border: var(--p-border-width-0165) solid var(--p-color-input-border) !important;
          --pc-button-box-shadow: none;
        }
      `}
    </style>
    </>
  );
};
