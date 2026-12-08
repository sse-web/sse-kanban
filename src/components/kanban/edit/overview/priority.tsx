import { Priority } from "@prisma/client";
import { JSX, useState } from "react";
import Icons from "./icons";

const PrioritySection = ({
  currentPriority,
  onChange,
}: {
  currentPriority: Priority;
  onChange: (p: "low" | "medium" | "high") => void;
}) => {
  const [ripple, setRipple] = useState<{
    size: number;
    x: number;
    y: number;
  } | null>(null);

  const handlePriorityClick = (
    e: React.MouseEvent<HTMLButtonElement>,
    value: Priority
  ) => {
    onChange(value);
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    setRipple({ size, x, y });
    setTimeout(() => setRipple(null), 550);
  };

  const renderButton = (level: Priority, Icon: () => JSX.Element) => {
    const isActive = currentPriority === level;
    return (
      <button
        className={`MuiButtonBase-root ${
          isActive ? "css-1x2naze" : "css-cx8n5a"
        }`}
        onMouseDown={(e) => handlePriorityClick(e, level)}
        type="button"
      >
        <Icon />
        {level}
        <span className="MuiTouchRipple-root css-4mb1j7">
          {ripple && isActive && (
            <span
              className="css-19ri5qq MuiTouchRipple-ripple MuiTouchRipple-rippleVisible"
              style={{
                width: ripple.size,
                height: ripple.size,
                top: ripple.y,
                left: ripple.x,
              }}
            >
              <span className="MuiTouchRipple-child"></span>
            </span>
          )}
        </span>
      </button>
    );
  };

  return (
    <div className="MuiBox-root css-70qvj9">
      <span className="css-7wf9v8">Priority</span>
      <div className="MuiBox-root css-jshobi">
        {renderButton("low", Icons.PriorityLow)}
        {renderButton("medium", Icons.PriorityMedium)}
        {renderButton("high", Icons.PriorityHigh)}
      </div>
    </div>
  );
};

export default PrioritySection;
