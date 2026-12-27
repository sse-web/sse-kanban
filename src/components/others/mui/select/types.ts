import { RefObject } from "react";

export interface ISelectOption {
  id: string | number;
  label: React.ReactNode;
  value: any;
}

export interface OpenSelectProps {
  trigger: HTMLElement;
  options: ISelectOption[];
  selectedValue?: string | number | null;
  onSelect: (value: any) => void;
}

export interface IGlobalSelectContext {
  openSelect: (params: OpenSelectProps) => void;
  closeSelect: () => void;
}

export interface PositionProps {
  top: number;
  left: number;
  transformOrigin: string;
}

export interface SelectProps {
  menuRef: RefObject<HTMLDivElement | null>;
  isOpen: boolean;
  position: PositionProps;
  options: ISelectOption[];
  selectedValue: string | number | null;
  handleOptionClick: (val: any) => void;
  closeSelect: () => void;
}
