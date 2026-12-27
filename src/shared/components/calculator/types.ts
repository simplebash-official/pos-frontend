export type CalculatorOperator = '+' | '-' | '×' | '÷';

export interface CalculatorHistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

export interface CalculatorState {
  display: string;
  expression: string;
  previousValue: number | null;
  currentOperator: CalculatorOperator | null;
  waitingForNewOperand: boolean;
  hasError: boolean;
  history: CalculatorHistoryItem[];
  /** Goes up with every error, so the display shakes again for a second one. */
  errorVersion: number;
}

export interface OpenCalculatorOptions {
  initialValue?: string | number;
  onSelectResult?: (value: string) => void;
  title?: string;
}

export interface CalculatorContextType {
  isOpen: boolean;
  options: OpenCalculatorOptions | null;
  openCalculator: (options?: OpenCalculatorOptions) => void;
  closeCalculator: () => void;
}
