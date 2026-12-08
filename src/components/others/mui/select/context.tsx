import React from "react";
import { IGlobalSelectContext, ISelectOption, PositionProps } from "./types";
import MuiSelect from "./component";

const GlobalSelectContext = React.createContext<IGlobalSelectContext | null>(
  null
);

export const GlobalSelectProvider = ({ children }: React.PropsWithChildren) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [options, setOptions] = React.useState<ISelectOption[]>([]);
  const [selectedValue, setSelectedValue] = React.useState<
    string | number | null
  >(null);

  const [position, setPosition] = React.useState<PositionProps>({
    top: 0,
    left: 0,
    transformOrigin: "0px 0px",
  });

  const onSelectRef = React.useRef<((value: any) => void) | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);

  const closeSelect = React.useCallback(() => {
    setIsOpen(false);
    triggerRef.current = null;
  }, []);

  const openSelect = React.useCallback<IGlobalSelectContext["openSelect"]>(
    ({ trigger, options, selectedValue, onSelect }) => {
      const rect = trigger.getBoundingClientRect();
      const menuWidth = 180;
      const estimatedHeight = Math.min(options.length * 42 + 16, 280);
      const top = Math.max(
        8,
        Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - 8)
      );
      const left = Math.max(
        8,
        Math.min(rect.left, window.innerWidth - menuWidth - 8)
      );

      setPosition({
        top,
        left,
        transformOrigin: "top left",
      });

      triggerRef.current = trigger;
      setOptions(options);
      setSelectedValue(selectedValue ?? null);
      onSelectRef.current = onSelect;
      setIsOpen(true);
    },
    []
  );

  const handleOptionClick = (val: any) => {
    if (onSelectRef.current) {
      onSelectRef.current(val);
    }
    closeSelect();
  };

  React.useEffect(() => {
    const handleResize = () => {
      if (isOpen) closeSelect();
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isOpen, closeSelect]);

  return (
    <GlobalSelectContext.Provider value={{ openSelect, closeSelect }}>
      {children}

      {isOpen && (
        <MuiSelect
          menuRef={menuRef}
          isOpen={isOpen}
          position={position}
          options={options}
          selectedValue={selectedValue}
          handleOptionClick={handleOptionClick}
          closeSelect={closeSelect}
        />
      )}
    </GlobalSelectContext.Provider>
  );
};

export const useGlobalSelect = () => {
  const context = React.useContext(GlobalSelectContext);
  if (!context) {
    throw new Error("useGlobalSelect must be used within GlobalSelectProvider");
  }
  return context;
};
