import React from 'react';
import {
  Book,
  BookOpen,
  Box,
  ListChecks,
  Megaphone,
  MessageSquareText,
  Radio,
  Store,
  Users,
} from 'lucide-react';
import type { ToolId } from '../types/wopy';

interface PinIconProps {
  filled: boolean;
  className?: string;
}

export const UprightPinIcon: React.FC<PinIconProps> = ({ filled, className = '' }) => {
  if (filled) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M7.5 3.5H16.5V5.6L15 7.4V12.5L17.5 14.7V16.5H12.9V21.5L12 22.3L11.1 21.5V16.5H6.5V14.7L9 12.5V7.4L7.5 5.6V3.5Z"
          fill="#18181B"
        />
      </svg>
    );
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 4H16V5.5L14.5 7.2V12.8L17 15V16.3H12.7V21.2L12 22L11.3 21.2V16.3H7V15L9.5 12.8V7.2L8 5.5V4Z"
        stroke="#9CA3AF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const AgentFaceIcon: React.FC<{ className?: string }> = ({
  className = 'h-[20px] w-[20px]',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M8.2 10.6C8.8 8.3 10.3 7.3 12 7.3C13.7 7.3 15.2 8.3 15.8 10.6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <circle cx="9.8" cy="13.2" r="0.95" fill="currentColor" />
    <circle cx="14.2" cy="13.2" r="0.95" fill="currentColor" />
  </svg>
);

export const ToolIcon: React.FC<{ toolId: ToolId; className?: string }> = ({
  toolId,
  className = 'h-[20px] w-[20px]',
}) => {
  switch (toolId) {
    case 'chat':
      return <MessageSquareText className={className} strokeWidth={1.8} />;
    case 'libreta':
      return <BookOpen className={className} strokeWidth={1.8} />;
    case 'clientes':
      return <Users className={className} strokeWidth={1.8} />;
    case 'inventario':
      return <Box className={className} strokeWidth={1.8} />;
    case 'notas':
      return <ListChecks className={className} strokeWidth={1.8} />;
    case 'tienda':
      return <Store className={className} strokeWidth={1.8} />;
    case 'agentes':
      return <AgentFaceIcon className={className} />;
    case 'conocimiento':
      return <Book className={className} strokeWidth={1.8} />;
    case 'campanas':
      return <Megaphone className={className} strokeWidth={1.8} />;
    case 'canales':
      return <Radio className={className} strokeWidth={1.8} />;
  }
};
