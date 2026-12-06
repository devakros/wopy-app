import React from 'react';
import { Shirt, Tag, Watch } from 'lucide-react';
import type { CategoryIconKind } from '../types/wopy';

interface CategoryIconProps {
  kind: CategoryIconKind | 'hanger';
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  kind,
  className = 'h-5 w-5',
}) => {
  switch (kind) {
    case 'shoe':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 16v-2.38C4 12.1 4.97 10.75 6.4 10.3l2.4-.75L12.5 5l2.5 2.5c1.1 1.1 2.5 1.8 4 2.1.6.12 1 .66 1 1.27V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
          <path d="M4 15h16" />
          <path d="M11 8.5 12.8 10" />
        </svg>
      );

    case 'pants':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M7 3h10l1.5 17.5a1 1 0 0 1-1 1.1h-3.2a1 1 0 0 1-1-.9L12 10.5l-1.3 10.2a1 1 0 0 1-1 .9H6.5a1 1 0 0 1-1-1.1L7 3Z" />
          <path d="M7 6.5h10" />
        </svg>
      );

    case 'hat':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 14.5A7.5 7.5 0 0 1 11.5 7h1A7.5 7.5 0 0 1 20 14.5" />
          <path d="M3 15.5c4.5-1.2 10.5-1.2 18.5.5-.8 1.6-2.8 2.5-5.5 2.5H6.5C4.2 18.5 3 17.2 3 15.5Z" />
          <circle cx="12" cy="5.5" r="1" />
        </svg>
      );

    case 'perfume':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="9.5" y="3.5" width="5" height="3" rx="1" />
          <path d="M10.5 6.5h3v2h-3z" />
          <rect x="6" y="8.5" width="12" height="12" rx="3" />
          <path d="M9.5 13h5" />
          <path d="M17.5 5h2" />
        </svg>
      );

    case 'watch':
      return <Watch className={className} strokeWidth={1.75} aria-hidden="true" />;

    case 'bag':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M6 8h12l1 12H5L6 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      );

    case 'shirt':
      return <Shirt className={className} strokeWidth={1.75} aria-hidden="true" />;

    case 'hanger':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 6.5a2 2 0 1 1 2-2c0 .9-.6 1.5-2 2v1.6" />
          <path d="M12 8.1 3.7 13.7A1.4 1.4 0 0 0 4.5 16h15a1.4 1.4 0 0 0 .8-2.3L12 8.1Z" />
        </svg>
      );

    case 'tag':
    default:
      return <Tag className={className} strokeWidth={1.75} aria-hidden="true" />;
  }
};
