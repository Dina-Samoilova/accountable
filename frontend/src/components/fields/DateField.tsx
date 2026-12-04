import { type InputHTMLAttributes, forwardRef } from "react";
import { TextField } from "./TextField";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
  hint?: string;
  fieldClassName?: string;
}

export const DateField = forwardRef<HTMLInputElement, Props>(function DateField(props, ref) {
  return <TextField ref={ref} type="date" {...props} />;
});
