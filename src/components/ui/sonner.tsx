'use client'
import {
  CircleCheck,
  CircleAlert,
  TriangleAlert,
  Info,
  LoaderCircle,
  X,
} from 'lucide-react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
const Toaster = ({ toastOptions, ...props }: ToasterProps) => (
  <Sonner
    theme="dark"
    position="bottom-right"
    expand
    offset={16}
    mobileOffset={12}
    gap={8}
    duration={4200}
    icons={{
      success: <CircleCheck />,
      info: <Info />,
      warning: <CircleAlert />,
      error: <TriangleAlert />,
      loading: <LoaderCircle />,
      close: <X />,
    }}
    {...props}
    className="system-toasts"
    richColors={false}
    toastOptions={{
      ...toastOptions,
      unstyled: true,
      closeButtonAriaLabel: 'Dismiss',
      classNames: {
        ...toastOptions?.classNames,
        toast: 'toast system-toast',
        title: 'system-toast-title',
        description: 'small',
        actionButton: 'btn btn-sm',
        cancelButton: 'btn btn-sm',
        closeButton: 'btn btn-quiet btn-sm btn-icon',
      },
    }}
  />
)
export { Toaster }
