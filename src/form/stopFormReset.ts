/** Stops a form's fields from being put back to how they started, until the signal is aborted. */
export function stopFormReset({ form, signal }: { form: HTMLFormElement; signal: AbortSignal }) {
  form.addEventListener('reset', (resetEvent) => resetEvent.preventDefault(), { signal })
}
