/* eslint-disable @typescript-eslint/no-explicit-any */
import { VisuallyHidden } from '@ariakit/react'
import {
  dateFormat,
  dateFormatWithTime,
  timeFormat,
} from '@island.is/shared/constants'
import cn from 'classnames'
import getYear from 'date-fns/getYear'
import isValid from 'date-fns/isValid'
import en from 'date-fns/locale/en-US'
import is from 'date-fns/locale/is'
import parse from 'date-fns/parse'
import range from 'lodash/range'
import * as React from 'react'
import {
  ComponentProps,
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  default as ReactDatePicker,
  DatePickerProps as ReactDatePickerProps,
  registerLocale,
} from 'react-datepicker'
import { Icon } from '../IconRC/Icon'
import { ErrorMessage } from '../Input/ErrorMessage'
import { Text } from '../Text/Text'

import { theme } from '@island.is/island-ui/theme'
import { Box } from '../Box/Box'
import { Input } from '../Input/Input'
import { InputProps } from '../Input/types'
import { Select } from '../Select/Select'
import CustomCalendarContainer from './CustomCalendarContainer'
import * as styles from './DatePicker.css'
import * as coreStyles from './react-datepicker.css'
import { DatePickerCustomHeaderProps, DatePickerProps } from './types'

const languageConfig = {
  is: {
    format: dateFormat.is,
    formatWithTime: dateFormatWithTime.is,
    timeFormat: timeFormat.is,
    locale: is,
    parseFallbacks: ['d.M.yyyy', 'dd/MM/yyyy', 'd/M/yyyy'],
  },
  en: {
    format: dateFormat.en,
    formatWithTime: dateFormatWithTime.en,
    timeFormat: timeFormat.en,
    locale: en,
    parseFallbacks: ['d/M/yyyy', 'dd.MM.yyyy', 'd.M.yyyy'],
  },
}

const tryParseDate = (
  str: string,
  primary: string,
  fallbacks: string[],
): Date | null => {
  for (const fmt of [primary, ...fallbacks]) {
    const d = parse(str.trim(), fmt, new Date())
    if (isValid(d)) return d
  }
  return null
}

type CalendarContainerProps = ComponentProps<typeof CustomCalendarContainer>

const CalendarContainerContext = createContext<Omit<
  CalendarContainerProps,
  'children' | 'className'
> | null>(null)

// Must keep the same identity between renders. An inline component would
// remount the calendar on every change, and the time input would lose focus
// in the middle of typing.
const CalendarContainer = (
  props: Pick<CalendarContainerProps, 'children' | 'className'>,
) => {
  const context = useContext(CalendarContainerContext)
  return context && <CustomCalendarContainer {...props} {...context} />
}

export const DatePicker: React.FC<React.PropsWithChildren<DatePickerProps>> = ({
  name,
  id = name,
  label,
  placeholderText,
  locale = 'en',
  minDate,
  maxDate,
  excludeDates,
  selected,
  disabled = false,
  errorMessage,
  hasError = Boolean(errorMessage),
  handleChange,
  onInputClick,
  handleCloseCalendar,
  handleOpenCalendar,
  handleClear,
  required,
  ariaLabelledBy,
  inputName = '',
  backgroundColor = 'white',
  appearInline = false,
  size = 'md',
  icon = { name: 'calendar', type: 'outline' },
  minYear,
  maxYear,
  showTimeInput = false,
  timeInputLabel = 'Tími:',
  readOnly = false,
  calendarStartDay = 0,
  range = false,
  ranges,
  selectedRange,
  highlightWeekends = false,
  isClearable = false,
  clearLabel,
  displaySelectInput = false,
  detachedCalendar = false,
  fixedHeight = false,
}) => {
  const isValidDate = (d: unknown): d is Date =>
    d instanceof Date && !isNaN((d as Date).getTime())
  const normalizeDate = (d?: Date | null) => (d && isValidDate(d) ? d : null)

  const [startDate, setStartDate] = useState<Date | null>(
    normalizeDate(range ? selectedRange?.startDate : selected) ?? null,
  )
  const [endDate, setEndDate] = useState<Date | null>(
    normalizeDate(range ? selectedRange?.endDate : null) ?? null,
  )
  const datePickerRef = useRef<ReactDatePicker>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [datePickerState, setDatePickerState] = useState<'open' | 'closed'>(
    'closed',
  )
  const [isOpen, setIsOpen] = useState(false)
  const hoverDateRef = React.useRef<Date | null>(null)
  // Blocks onChange during typing; reset async so calendar clicks are unaffected.
  const isTypingInInputRef = useRef(false)
  const [shouldAlignEnd, setShouldAlignEnd] = useState(false)

  const currentLanguage = languageConfig[locale]
  const errorId = `${id}-error`
  const ariaError = hasError
    ? {
        'aria-invalid': 'true',
        'aria-describedby': errorId,
      }
    : {}

  useEffect(() => {
    if (locale === 'en') {
      registerLocale('en', en)
    } else {
      registerLocale('is', is)
    }
  }, [locale])

  useEffect(() => {
    if (range && selectedRange) {
      setStartDate(normalizeDate(selectedRange.startDate) ?? null)
      setEndDate(normalizeDate(selectedRange.endDate) ?? null)
    } else {
      setStartDate(normalizeDate(selected) ?? null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, selectedRange])

  // Commits a fully typed "start - end" input value. Returns the committed
  // range when the value parses, or null otherwise. Skips the change callback
  // when the parsed range matches what is already selected (e.g. the calendar
  // closing right after a click selection).
  const commitTypedRange = (value: string | undefined): [Date, Date] | null => {
    if (!value || value.trim() === '') return null
    const parts = value.split(/\s*-\s*/)
    if (parts.length !== 2) return null
    const fmt = showTimeInput
      ? currentLanguage.formatWithTime
      : currentLanguage.format
    const fallbacks = showTimeInput ? [] : currentLanguage.parseFallbacks
    const parsedStart = tryParseDate(parts[0], fmt, fallbacks)
    const parsedEnd = tryParseDate(parts[1], fmt, fallbacks)
    if (!parsedStart || !parsedEnd) return null
    const [start, end] =
      parsedEnd < parsedStart
        ? [parsedEnd, parsedStart]
        : [parsedStart, parsedEnd]
    const unchanged =
      start.getTime() === startDate?.getTime() &&
      end.getTime() === endDate?.getTime()
    if (!unchanged) {
      setStartDate(start)
      setEndDate(end)
      ;(datePickerRef.current as any)?.setState({ inputValue: null })
      handleChange && handleChange(start, end)
    }
    return [start, end]
  }

  // react-datepicker passes an event when a day is picked or a date is typed,
  // but not when the time input changes. The calendar has to stay open for
  // time changes, since they fire on every keystroke.
  const isTimeInputChange = (event?: React.SyntheticEvent<any>) =>
    showTimeInput && !event

  // react-datepicker 9 types its props as a discriminated union on
  // selectsRange, so the mode-dependent props are built with literal values.
  const selectionModeProps = range
    ? {
        selectsRange: true as const,
        endDate,
        onChange: (date: any, event?: React.SyntheticEvent<any>) => {
          if (isTypingInInputRef.current) {
            // Typed ranges are committed by the Enter handler below.
            // (react-datepicker 9 parses a fully typed range in a
            // single change event, which would commit mid-typing.)
            return
          }

          const [start, end] = date

          if (start === null && end === null) {
            setStartDate(null)
            setEndDate(null)
            return
          }

          if (
            start instanceof Date &&
            !isNaN(start.getTime()) &&
            (end === null || (end instanceof Date && !isNaN(end.getTime())))
          ) {
            if (
              end === null &&
              startDate !== null &&
              endDate === null &&
              start < startDate &&
              !isTimeInputChange(event)
            ) {
              setStartDate(start)
              setEndDate(startDate)
              hoverDateRef.current = null
              setIsOpen(false)
              ;(datePickerRef.current as any)?.setState({
                inputValue: null,
              })
              handleChange && handleChange(start, startDate)
              return
            }

            setStartDate(start)
            setEndDate(end)

            if (end !== null) {
              hoverDateRef.current = null
              if (!isTimeInputChange(event)) setIsOpen(false)
              if (handleChange) {
                handleChange(start, end)
              }
            } else {
              setIsOpen(true)
            }
          }
        },
      }
    : {
        onChange: (date: any, event?: React.SyntheticEvent<any>) => {
          if (date === null) {
            setStartDate(null)
            setIsOpen(false)
            return
          }
          if (date instanceof Date && !isNaN(date.getTime())) {
            setStartDate(date)
            handleChange && handleChange(date)
            if (!isTimeInputChange(event)) setIsOpen(false)
          }
        },
      }

  return (
    <div
      ref={containerRef}
      className={coreStyles.root}
      data-testid="datepicker"
    >
      <div
        className={cn(styles.root, 'island-ui-datepicker', {
          [styles.small]: size === 'sm',
          [styles.extraSmall]: size === 'xs',
          [styles.medium]: size === 'md',
          [styles.detached]: detachedCalendar,
        })}
      >
        <CalendarContainerContext.Provider
          value={{
            startDate,
            endDate,
            setDate: (startDay, endDay) => {
              setStartDate(startDay)
              setEndDate(endDay ?? null)

              if (startDay && endDay) {
                handleChange && handleChange(startDay, endDay)
                setIsOpen(false)
              }
            },
            ranges,
            highlightWeekends,
            displaySelectInput,
          }}
        >
          <ReactDatePicker
            ref={datePickerRef}
            popperClassName={cn(styles.popper, {
              [styles.popperInline]: appearInline,
              [styles.popperXsmall]: size === 'xs',
              [styles.popperSmall]: size === 'sm',
              [styles.popperSmallWithoutLabel]: size === 'sm' && !label,
              [styles.popperWithoutLabel]: size === 'md' && !label,
              [styles.popperAlignEnd]: shouldAlignEnd,
            })}
            id={id}
            name={name}
            disabled={disabled}
            preventOpenOnFocus={range}
            selected={
              range ? undefined : normalizeDate(startDate ?? selected) ?? null
            }
            locale={currentLanguage.locale ?? 'is'}
            minDate={minDate}
            maxDate={maxDate}
            excludeDates={excludeDates}
            formatWeekDay={(nameOfDay) => nameOfDay.toString().substr(0, 3)}
            dateFormat={
              showTimeInput
                ? currentLanguage.formatWithTime
                : currentLanguage.format
            }
            fixedHeight={fixedHeight}
            showPopperArrow={false}
            popperPlacement="bottom-start"
            open={isOpen}
            onInputClick={() => {
              if (!range) setIsOpen(true)
              onInputClick && onInputClick()
            }}
            onCalendarOpen={() => {
              if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect()
                const calendarWidth = 310
                setShouldAlignEnd(rect.left + calendarWidth > window.innerWidth)
              }
              setDatePickerState('open')
              setIsOpen(true)
              handleOpenCalendar && handleOpenCalendar()
            }}
            onCalendarClose={() => {
              setDatePickerState('closed')
              setIsOpen(false)
              hoverDateRef.current = null
              // A typed range must also commit when the calendar closes without
              // Enter (click outside, tab away) — otherwise the input is
              // silently discarded.
              const committed = range
                ? commitTypedRange(
                    containerRef.current?.querySelector('input')?.value,
                  )
                : null
              handleCloseCalendar &&
                handleCloseCalendar(committed?.[0] ?? startDate)
            }}
            // We handle closing manually in range mode
            shouldCloseOnSelect={!range}
            onClickOutside={() => setIsOpen(false)}
            closeOnScroll={false}
            {...selectionModeProps}
            onChangeRaw={(e) => {
              if (!range) return
              // handleSelect also calls onChangeRaw before onChange — skip for calendar clicks.
              if (!(e?.target instanceof HTMLInputElement)) return
              isTypingInInputRef.current = true
              setTimeout(() => {
                isTypingInInputRef.current = false
              }, 0)
              const v = e.target.value
              if (!v || v.trim() === '') {
                setStartDate(null)
                setEndDate(null)
              }
            }}
            onKeyDown={(e) => {
              if (!range) {
                if (e.key === 'Enter' || e.key === 'ArrowDown') setIsOpen(true)
                if (e.key === 'Escape') setIsOpen(false)
                return
              }

              if (e.key === 'Escape') {
                setIsOpen(false)
                return
              }
              if (e.key === 'ArrowDown') {
                setIsOpen(true)
                return
              }
              if (e.key === 'Enter') {
                e.preventDefault()
                if (commitTypedRange((e.target as HTMLInputElement).value)) {
                  setIsOpen(false)
                }
              }
            }}
            onDayMouseEnter={
              range
                ? (date: Date) => {
                    hoverDateRef.current = startDate && !endDate ? date : null
                  }
                : undefined
            }
            dayClassName={
              range
                ? (date: Date) => {
                    const hover = hoverDateRef.current
                    if (!startDate || endDate !== null || !hover) return ''
                    if (hover >= startDate) return ''
                    return date >= hover && date <= startDate
                      ? 'react-datepicker__day--in-selecting-range'
                      : ''
                  }
                : undefined
            }
            startDate={startDate}
            required={required}
            ariaLabelledBy={ariaLabelledBy}
            autoComplete="off"
            calendarClassName={cn({
              [styles.backgroundBlue]: backgroundColor === 'blue',
            })}
            customInput={
              <CustomInput
                name={inputName}
                label={label}
                fixedFocusState={
                  detachedCalendar ? false : datePickerState === 'open'
                }
                hasError={hasError}
                placeholderText={placeholderText}
                onInputClick={onInputClick}
                backgroundColor={backgroundColor}
                icon={icon}
                isClearable={isClearable}
                clearLabel={clearLabel}
                size={size}
                onClick={onInputClick}
                onIconClick={
                  range ? () => setIsOpen((prev) => !prev) : undefined
                }
                onClear={() => {
                  setStartDate(null)
                  setEndDate(null)
                  handleClear && handleClear()
                  setIsOpen(false)
                }}
              />
            }
            calendarStartDay={highlightWeekends ? 1 : calendarStartDay}
            timeFormat={currentLanguage.timeFormat}
            timeInputLabel={timeInputLabel}
            showTimeInput={showTimeInput}
            readOnly={readOnly}
            renderCustomHeader={(props) => (
              <CustomHeader
                locale={currentLanguage.locale}
                minYear={minYear}
                maxYear={maxYear}
                displaySelectInput={displaySelectInput}
                {...props}
              />
            )}
            calendarContainer={CalendarContainer}
            {...ariaError}
          />
        </CalendarContainerContext.Provider>
        {hasError && errorMessage && (
          <ErrorMessage id={errorId}>{errorMessage}</ErrorMessage>
        )}
      </div>
    </div>
  )
}

const CustomInput = forwardRef<
  HTMLInputElement | HTMLTextAreaElement,
  InputProps & {
    placeholderText?: string
    isClearable?: boolean
    clearLabel?: string
    onClear?: () => void
    onInputClick?: ReactDatePickerProps['onInputClick']
    onIconClick?: () => void
  }
>(
  (
    {
      className,
      placeholderText,
      onInputClick,
      onIconClick,
      fixedFocusState,
      icon,
      onClick,
      onClear,
      isClearable,
      clearLabel,
      ...props
    },
    ref,
  ) => (
    <Input
      {...props}
      icon={
        onIconClick && icon
          ? {
              ...icon,
              onClick: onIconClick,
              ariaLabel: 'Open calendar',
            }
          : icon
      }
      onClick={onIconClick ? undefined : onClick}
      ref={ref}
      fixedFocusState={fixedFocusState}
      placeholder={placeholderText}
      buttons={
        isClearable
          ? [
              {
                name: 'close',
                type: 'outline',
                label: clearLabel || 'Clear',
                onClick: onClear,
                disabled: props.disabled,
              },
            ]
          : undefined
      }
    />
  ),
)

const monthsIndex = [...Array(12).keys()]

const CustomHeader = ({
  date,
  decreaseMonth,
  increaseMonth,
  changeMonth,
  changeYear,
  locale,
  minYear,
  maxYear,
  displaySelectInput = false,
}: DatePickerCustomHeaderProps) => {
  const monthRef = useRef<HTMLSpanElement>(null)
  const month = locale.localize ? locale.localize.month(date.getMonth()) : ''
  const months = monthsIndex.map((i) => {
    if (locale.localize) {
      return locale.localize.month(i)
    }
    return undefined
  })

  const year = getYear(date)
  const currentYear = new Date().getFullYear()
  const defaultMin = currentYear - 100
  const defaultMax = currentYear + 10
  const years =
    (minYear && maxYear && minYear < maxYear && range(minYear, maxYear + 1)) ??
    range(defaultMin, defaultMax + 1)

  return (
    <div
      className={cn(styles.customHeaderContainer, 'date-picker-custom-header')}
    >
      <button
        type="button"
        onClick={decreaseMonth}
        className={styles.decreaseButton}
        aria-label="Previous month"
      >
        <Icon icon="chevronBack" type="outline" color="blue400" />
      </button>
      {displaySelectInput ? (
        <Box
          display="flex"
          flexDirection="row"
          alignItems="center"
          columnGap={1}
          flexWrap="wrap"
          justifyContent="center"
        >
          <VisuallyHidden>
            <Text variant="h4" as="span" ref={monthRef}>
              {month}
            </Text>
          </VisuallyHidden>
          <Select
            size="xs"
            aria-label="Select month"
            className={styles.headerSelect}
            value={{ label: month.slice(0, 3), value: month }}
            onChange={(selectedOption) =>
              changeMonth(months.indexOf(selectedOption?.value))
            }
            options={months.map((option) => ({
              label: option.slice(0, 3),
              value: option,
            }))}
            styles={{
              control: (base) => ({
                ...base,
                textAlign: 'center',
                width: 'auto',
                marginRight: theme.spacing.smallGutter,
              }),
            }}
          />
          {years && years.length > 0 && (
            <Select
              size="xs"
              aria-label="Select year"
              className={styles.headerSelect}
              value={{
                label: year.toString(),
                value: year,
              }}
              onChange={(selectedOption) =>
                changeYear(Number(selectedOption?.value ?? year))
              }
              options={years.map((option) => ({
                label: option.toString(),
                value: option,
              }))}
              styles={{
                control: (base) => ({
                  ...base,
                  textAlign: 'center',
                  width: 'auto',
                  marginRight: theme.spacing.smallGutter,
                }),
              }}
            />
          )}
        </Box>
      ) : (
        <div>
          <VisuallyHidden>
            <Text variant="h4" as="span" ref={monthRef}>
              {month}
            </Text>
          </VisuallyHidden>

          <select
            aria-label="Select month"
            className={styles.headerSelect}
            value={month}
            onChange={({ target: { value } }) =>
              changeMonth(months.indexOf(value))
            }
            style={{
              textAlign: 'center',
              width: 'auto',
              marginRight: theme.spacing[1],
            }}
          >
            {months.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          {years && years.length > 0 ? (
            <select
              className={styles.headerSelect}
              value={date.getFullYear()}
              onChange={({ target: { value } }) => changeYear(parseInt(value))}
            >
              {years.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <Text variant="h4" as="span">
              {getYear(date)}
            </Text>
          )}
        </div>
      )}

      <button
        data-testid="datepickerIncreaseMonth"
        type="button"
        onClick={increaseMonth}
        className={styles.increaseButton}
        aria-label="Next month"
      >
        <Icon icon="chevronForward" type="outline" color="blue400" />
      </button>
    </div>
  )
}
