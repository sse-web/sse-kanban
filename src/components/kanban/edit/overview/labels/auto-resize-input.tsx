import { useEffect, useRef } from "react";

interface AutoResizeInputProps {
  id: number | string;
  value: string;
  onChange: (val: string) => void;
  onBlur: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  autoFocus?: boolean;
  textColor?: string;
  minWidth?: string;
}

const AutoResizingInput = ({
  id,
  value,
  onChange,
  onBlur,
  onKeyDown,
  placeholder = "",
  autoFocus = false,
  textColor = "inherit",
  minWidth = "20px",
}: AutoResizeInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <span
      style={{
        display: "inline-grid",
        alignItems: "center",
        justifyContent: "center",
        verticalAlign: "middle",
        minWidth: minWidth,
        maxWidth: "100%",
      }}
    >
      <span
        style={{
          gridArea: "1 / 1 / 2 / 2",
          visibility: "hidden",
          whiteSpace: "pre",
          font: "inherit",
          padding: 0,
          margin: 0,
          height: "100%",
          content: value || placeholder || " ",
        }}
      >
        {value || placeholder}
      </span>

      <input
        ref={inputRef}
        name={String(id)}
        value={value}
        size={value.length}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        style={{
          gridArea: "1 / 1 / 2 / 2",
          width: "100%",
          minWidth: 0,
          background: "transparent",
          border: "none",
          outline: "none",
          color: textColor,
          font: "inherit", // Crucial: inherits the styling from your .css-1wc8lf5 class
          padding: 0,
          margin: 0,
          textAlign: "center",
        }}
      />
    </span>
  );
};

export default AutoResizingInput;
