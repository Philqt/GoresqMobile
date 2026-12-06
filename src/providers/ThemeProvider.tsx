import React, { createContext, useContext, useEffect, useState } from 'react';
import { authStorage } from '../utils/storage';

type ThemeContextType = {
  isDarkMode: boolean;
  toggleDarkMode: (value: boolean) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  isDarkMode: false,
  toggleDarkMode: () => {},
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    // Load preference on startup
    authStorage.getItem('isDarkMode').then((value) => {
      if (value !== null) {
        setIsDarkMode(value === 'true');
      }
    });
  }, []);

  const toggleDarkMode = (value: boolean) => {
    setIsDarkMode(value);
    authStorage.setItem('isDarkMode', value.toString());
  };

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
