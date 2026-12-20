import React from "react";

interface KeySquircleMarkProps {
  className?: string;
}

export function KeySquircleMark({
  className = "h-5 w-5",
}: KeySquircleMarkProps) {
  return (
    <svg
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M18 8H38C43.523 8 48 12.477 48 18V38C48 43.523 43.523 48 38 48H18C12.477 48 8 43.523 8 38V18C8 12.477 12.477 8 18 8ZM23 28L40 16.5V39.5L23 28Z"
        fill="currentColor"
      />
    </svg>
  );
}
