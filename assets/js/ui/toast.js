function ensureRegion() {
  let region = document.querySelector("[data-toast-region]");
  if (!region) {
    region = document.createElement("div");
    region.className = "tr-toast-region";
    region.setAttribute("data-toast-region", "");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "false");
    document.body.appendChild(region);
  }
  return region;
}

export function showToast(
  message,
  { duration = 6000, action, dismissLabel } = {},
) {
  const region = ensureRegion();
  const toast = document.createElement("div");
  toast.className = "tr-toast tr-panel";
  toast.setAttribute("role", "status");

  const body = document.createElement("div");
  body.className = "tr-toast__body";

  const msg = document.createElement("p");
  msg.className = "tr-toast__msg";
  msg.textContent = String(message ?? "");
  body.appendChild(msg);

  if (action && action.label) {
    const actions = document.createElement("div");
    actions.className = "tr-toast__actions";

    if (action.href) {
      const link = document.createElement("a");
      link.className = "tr-btn tr-btn--secondary tr-btn--sm";
      link.href = action.href;
      link.textContent = action.label;
      actions.appendChild(link);
    } else {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tr-btn tr-btn--secondary tr-btn--sm";
      btn.textContent = action.label;
      btn.addEventListener("click", () => {
        if (typeof action.onClick === "function") {
          action.onClick();
        }
        dismiss();
      });
      actions.appendChild(btn);
    }

    body.appendChild(actions);
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "tr-toast__close";
  const lang = (document.documentElement.lang || "en").slice(0, 2);
  closeBtn.setAttribute(
    "aria-label",
    dismissLabel || (lang === "es" ? "Cerrar aviso" : "Dismiss notification"),
  );

  const closeIcon = document.createElement("span");
  closeIcon.className = "tr-icon tr-icon--close";
  closeIcon.setAttribute("aria-hidden", "true");
  closeBtn.appendChild(closeIcon);

  toast.appendChild(body);
  toast.appendChild(closeBtn);
  region.appendChild(toast);

  let timerId = null;
  let remaining = duration > 0 ? duration : 0;
  let startedAt = 0;
  let dismissed = false;

  function clearTimer() {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    if (dismissed || remaining <= 0) return;
    clearTimer();
    startedAt = Date.now();
    timerId = window.setTimeout(dismiss, remaining);
  }

  function pauseTimer() {
    if (timerId !== null) {
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
      clearTimer();
    }
  }

  function dismiss() {
    if (dismissed) return;
    dismissed = true;
    clearTimer();
    toast.remove();
  }

  closeBtn.addEventListener("click", dismiss);
  toast.addEventListener("mouseenter", pauseTimer);
  toast.addEventListener("mouseleave", startTimer);
  toast.addEventListener("focusin", pauseTimer);
  toast.addEventListener("focusout", (event) => {
    if (!toast.contains(event.relatedTarget)) {
      startTimer();
    }
  });

  if (remaining > 0) {
    startTimer();
  }

  return { dismiss, el: toast };
}
