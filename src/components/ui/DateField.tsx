// components/ui/DateField.tsx
// Selector de fecha (react-datepicker) con meses/años en desplegable y textos en español.
// Valor externo: cadena "YYYY-MM-DD" (igual que <input type="date">), para no cambiar
// el formato que ya guarda y consume el backend.
import DatePicker, { registerLocale } from "react-datepicker";
import { es } from "date-fns/locale/es";
import { format, isValid, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";
import "./DateField.css";

registerLocale("es", es);

interface DateFieldProps {
  name: string;
  value?: string | null;
  onChange: (event: { target: { name: string; value: string; type: string } }) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  minDate?: Date;
  maxDate?: Date;
}

const toDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) ? parsed : null;
};

export const DateField = ({
  name,
  value,
  onChange,
  placeholder = "dd/mm/aaaa",
  disabled,
  required,
  className = "",
  minDate = new Date(1930, 0, 1),
  maxDate = new Date(),
}: DateFieldProps) => (
  <DatePicker
    name={name}
    selected={toDate(value)}
    onChange={(date: Date | null) =>
      onChange({
        target: { name, value: date ? format(date, "yyyy-MM-dd") : "", type: "text" },
      })
    }
    locale="es"
    dateFormat="dd/MM/yyyy"
    placeholderText={placeholder}
    disabled={disabled}
    required={required}
    autoComplete="off"
    showMonthDropdown
    showYearDropdown
    dropdownMode="select"
    minDate={minDate}
    maxDate={maxDate}
    popperClassName="gimpa-datepicker-popper"
    className={className}
    wrapperClassName="w-full"
  />
);
