import { toast as sonnerToast } from "sonner";

type SonnerToast = typeof sonnerToast;
type PromiseOptions<T> = NonNullable<
  Parameters<typeof sonnerToast.promise<T>>[1]
>;

/** Like `toast.promise`, but returns the original promise so callers can await it. */
const promise = <T>(value: Promise<T>, options?: PromiseOptions<T>) => {
  sonnerToast.promise(value, options);
  return value;
};

/**
 * Sonner's `toast`, except `toast.promise` returns the original promise so
 * callers can `await` the result (and catch its error) while the toast
 * shows loading / success / error states.
 */
type Toast = ((...args: Parameters<SonnerToast>) => ReturnType<SonnerToast>) &
  Omit<SonnerToast, "promise"> & { promise: typeof promise };

export const toast: Toast =
  Object.assign(
    (...args: Parameters<SonnerToast>) => sonnerToast(...args),
    sonnerToast,
    { promise },
  );
