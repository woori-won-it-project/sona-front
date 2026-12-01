import { createContext, useContext } from 'react';
export const PortraitContext = createContext(null);
export function usePortraits() {
  return useContext(PortraitContext);
}
