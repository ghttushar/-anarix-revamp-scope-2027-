import { DateField } from '@/components/kit/DatePicker';

interface INotificationDayPickerProps {
  /** The picked day as "YYYY-MM-DD", or an empty string when no day is picked. */
  value: string;
  onChange: (value: string) => void;
}

/**
 * One day to look at: the app's date field (kit DateField). Empty shows every day; Clear goes back to that.
 * The popover sits above the drawer (z 1402 = NOTIFICATION_Z_INDEX.popover), and its keys stay out of the drawer's
 * Escape and Tab handling.
 */
export default function NotificationDayPicker({ value, onChange }: INotificationDayPickerProps) {
  return (
    <span onKeyDown={(e) => e.stopPropagation()}>
      <DateField
        value={value}
        onChange={onChange}
        placeholder="Any day"
        clearable
        disabledDays={{ after: new Date() }}
        align="end"
        popoverClassName="z-[1402]"
        className="w-[132px]"
        aria-label={value ? 'Change day' : 'Pick a day'}
      />
    </span>
  );
}
