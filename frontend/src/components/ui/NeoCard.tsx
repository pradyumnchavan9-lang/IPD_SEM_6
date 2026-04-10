import React from 'react';
import { cn } from '../../utils/cn';

interface NeoCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  variant?: 'white' | 'yellow' | 'black';
}

const NeoCard: React.FC<NeoCardProps> = ({ children, className, variant = 'white', ...props }) => {
  const variants = {
    white: 'bg-white text-black',
    yellow: 'bg-neo-yellow text-black',
    black: 'bg-black text-white',
  };

  return (
    <div 
      className={cn(
        'neo-border neo-shadow p-6 transition-all',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export default NeoCard;
