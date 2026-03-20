
import React, { createContext, useContext, useEffect, useState } from 'react';
import { EmbedSize } from '../types';

interface EmbedContextType {
  embedSize: EmbedSize;
}

const EmbedContext = createContext<EmbedContextType | undefined>(undefined);

export const EmbedProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [embedSize, setEmbedSize] = useState<EmbedSize>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('embedSize') as EmbedSize;
  });

  useEffect(() => {
    if (embedSize) {
      document.body.setAttribute('data-embed-size', embedSize);
    } else {
      document.body.removeAttribute('data-embed-size');
    }
  }, [embedSize]);

  return (
    <EmbedContext.Provider value={{ embedSize }}>
      {children}
    </EmbedContext.Provider>
  );
};

export const useEmbed = () => {
  const context = useContext(EmbedContext);
  if (context === undefined) {
    throw new Error('useEmbed must be used within an EmbedProvider');
  }
  return context;
};
